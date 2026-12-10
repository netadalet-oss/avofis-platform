CREATE OR REPLACE FUNCTION llx_internal.prepare_form_revision()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE d public.ll_form_drafts%ROWTYPE; t public.ll_public_form_library%ROWTYPE;
 f record; v record; c record; s record; n integer; rendered text:=''; control_rows jsonb;
BEGIN
 IF auth.uid() IS NULL OR NEW.owner_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'owner required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.draft_id::text,0));
 SELECT * INTO STRICT d FROM public.ll_form_drafts WHERE id=NEW.draft_id AND owner_id=NEW.owner_id;
 SELECT coalesce(max(version),0) INTO n FROM public.ll_form_revisions WHERE draft_id=NEW.draft_id AND owner_id=NEW.owner_id;
 IF NEW.version<>n+1 THEN RAISE EXCEPTION 'revision conflict'; END IF;
 SELECT * INTO STRICT t FROM public.ll_public_form_library WHERE path=d.template_path AND service_id=d.service_id AND source_sha256=d.source_sha256;
 IF NEW.field_values IS NULL OR NEW.control_states IS NULL OR jsonb_typeof(NEW.field_values)<>'object' OR jsonb_typeof(NEW.control_states)<>'object' OR octet_length(NEW.field_values::text)>2000000 OR octet_length(NEW.control_states::text)>500000 THEN RAISE EXCEPTION 'invalid values'; END IF;
 FOR v IN SELECT * FROM jsonb_each(NEW.field_values) LOOP
  IF jsonb_typeof(v.value)<>'string' OR length(v.value#>>'{}')>8000 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(t.fields) a WHERE a->>'id'=v.key) THEN RAISE EXCEPTION 'invalid field'; END IF;
 END LOOP;
 FOR c IN SELECT * FROM jsonb_each(NEW.control_states) LOOP
  IF jsonb_typeof(c.value)<>'object' THEN RAISE EXCEPTION 'invalid control'; END IF;
  SELECT p.rows INTO STRICT control_rows FROM public.ll_public_control_library p WHERE p.path=c.key AND p.service_id=d.service_id AND p.format='csv';
  FOR s IN SELECT * FROM jsonb_each(c.value) LOOP
   IF s.key !~ '^[1-9][0-9]{0,8}$' OR jsonb_typeof(s.value)<>'string' OR (s.value#>>'{}') NOT IN ('OPEN','OBSERVED','NEEDS_REVIEW') THEN RAISE EXCEPTION 'invalid control state'; END IF;
   IF s.key::int>=jsonb_array_length(control_rows) THEN RAISE EXCEPTION 'invalid control row'; END IF;
  END LOOP;
 END LOOP;
 FOR f IN SELECT value,ordinality FROM jsonb_array_elements(t.fields) WITH ORDINALITY LOOP
  rendered:=rendered||(t.chunks->>((f.ordinality-1)::int))||
   CASE WHEN nullif(btrim(NEW.field_values->>(f.value->>'id'), U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'),'') IS NULL THEN f.value->>'source' ELSE NEW.field_values->>(f.value->>'id') END;
 END LOOP;
 rendered:=rendered||(t.chunks->>jsonb_array_length(t.fields));
 IF rendered IS NULL OR octet_length(rendered)>4000000 THEN RAISE EXCEPTION 'draft size or template invalid'; END IF;
 NEW.rendered_text:=rendered; NEW.rendered_sha256:=encode(extensions.digest(convert_to(rendered,'UTF8'),'sha256'),'hex');
 RETURN NEW;
END $function$;
