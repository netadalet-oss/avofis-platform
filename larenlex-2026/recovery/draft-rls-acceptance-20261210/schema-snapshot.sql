-- ISOLATED TEST ONLY; never apply to production. No production rows.
CREATE ROLE anon NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE authenticated NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE SCHEMA auth;
CREATE SCHEMA extensions;
CREATE SCHEMA llx_internal;
CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
SET search_path=public,extensions,pg_catalog;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE TABLE public.ll_services(service_id text PRIMARY KEY);
CREATE TABLE public.ll_public_service_inventory(service_id text PRIMARY KEY);
CREATE TABLE public.ll_public_form_index(path text PRIMARY KEY);
CREATE TABLE public.ll_public_control_index(path text PRIMARY KEY);
CREATE TABLE public.ll_public_release_receipts(release_key text PRIMARY KEY);
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(auth.jwt()->>'sub','')::uuid $$;
GRANT USAGE ON SCHEMA public,auth,extensions,llx_internal TO anon,authenticated;
CREATE TABLE public.ll_form_templates (
  "path" text NOT NULL,
  "service_id" text NOT NULL,
  "source_sha256" text NOT NULL,
  "integrity" text NOT NULL,
  "source_text" text,
  "chunks" jsonb,
  "field_count" integer NOT NULL,
  "legal_status" text DEFAULT 'UNVERIFIED'::text NOT NULL,
  "publication" text DEFAULT 'BLOCKED'::text NOT NULL
);
CREATE TABLE public.ll_operator_roles (
  "user_id" uuid NOT NULL,
  "role" text NOT NULL,
  "approved_at" timestamp with time zone DEFAULT now() NOT NULL,
  "approved_by" uuid
);
CREATE TABLE public.ll_public_form_library (
  "path" text NOT NULL,
  "service_id" text NOT NULL,
  "source_sha256" text NOT NULL,
  "source_text" text NOT NULL,
  "chunks" jsonb NOT NULL,
  "fields" jsonb NOT NULL,
  "release_key" text NOT NULL
);
CREATE TABLE public.ll_public_control_library (
  "path" text NOT NULL,
  "service_id" text NOT NULL,
  "source_sha256" text NOT NULL,
  "source_text" text NOT NULL,
  "format" text NOT NULL,
  "rows" jsonb,
  "release_key" text NOT NULL
);
CREATE TABLE public.ll_form_drafts (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "owner_id" uuid NOT NULL,
  "template_path" text NOT NULL,
  "service_id" text NOT NULL,
  "source_sha256" text NOT NULL,
  "source_integrity" text DEFAULT 'BYTE_HASH_MATCH'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.ll_form_revisions (
  "draft_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "version" integer NOT NULL,
  "field_values" jsonb NOT NULL,
  "control_states" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "rendered_text" text NOT NULL,
  "rendered_sha256" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE public.ll_form_drafts ADD CONSTRAINT "ll_form_drafts_id_owner_id_key" UNIQUE (id, owner_id);
ALTER TABLE public.ll_form_drafts ADD CONSTRAINT "ll_form_drafts_pkey" PRIMARY KEY (id);
ALTER TABLE public.ll_form_drafts ADD CONSTRAINT "ll_form_drafts_source_integrity_check" CHECK ((source_integrity = 'BYTE_HASH_MATCH'::text));
ALTER TABLE public.ll_form_revisions ADD CONSTRAINT "ll_form_revisions_control_states_check" CHECK (((jsonb_typeof(control_states) = 'object'::text) AND (octet_length((control_states)::text) <= 500000)));
ALTER TABLE public.ll_form_revisions ADD CONSTRAINT "ll_form_revisions_field_values_check" CHECK (((jsonb_typeof(field_values) = 'object'::text) AND (octet_length((field_values)::text) <= 2000000)));
ALTER TABLE public.ll_form_revisions ADD CONSTRAINT "ll_form_revisions_pkey" PRIMARY KEY (draft_id, version);
ALTER TABLE public.ll_form_revisions ADD CONSTRAINT "ll_form_revisions_rendered_sha256_check" CHECK ((rendered_sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE public.ll_form_revisions ADD CONSTRAINT "ll_form_revisions_version_check" CHECK ((version > 0));
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_check" CHECK ((((integrity = 'BYTE_HASH_MATCH'::text) AND (source_text IS NOT NULL) AND (chunks IS NOT NULL) AND (jsonb_typeof(chunks) = 'array'::text) AND (jsonb_array_length(chunks) = (field_count + 1)) AND (encode(digest(convert_to(source_text, 'UTF8'::name), 'sha256'::text), 'hex'::text) = source_sha256)) OR ((integrity = 'UNRESOLVED'::text) AND (source_text IS NULL) AND (chunks IS NULL) AND (field_count = 0))));
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_field_count_check" CHECK ((field_count >= 0));
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_integrity_check" CHECK ((integrity = ANY (ARRAY['BYTE_HASH_MATCH'::text, 'UNRESOLVED'::text])));
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_legal_status_check" CHECK ((legal_status = 'UNVERIFIED'::text));
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_path_service_id_source_sha256_integrity_key" UNIQUE (path, service_id, source_sha256, integrity);
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_pkey" PRIMARY KEY (path);
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_publication_check" CHECK ((publication = 'BLOCKED'::text));
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_source_sha256_check" CHECK ((source_sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE public.ll_operator_roles ADD CONSTRAINT "ll_operator_roles_pkey" PRIMARY KEY (user_id);
ALTER TABLE public.ll_operator_roles ADD CONSTRAINT "ll_operator_roles_role_check" CHECK ((role = ANY (ARRAY['admin'::text, 'case_manager'::text, 'legal_professional'::text, 'content_reviewer'::text])));
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_check" CHECK ((encode(digest(convert_to(source_text, 'UTF8'::name), 'sha256'::text), 'hex'::text) = source_sha256));
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_check1" CHECK ((((format = 'csv'::text) AND (jsonb_typeof(rows) = 'array'::text)) OR ((format = 'md'::text) AND (rows IS NULL))));
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_format_check" CHECK ((format = ANY (ARRAY['csv'::text, 'md'::text])));
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_pkey" PRIMARY KEY (path);
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_source_sha256_check" CHECK ((source_sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_check" CHECK ((encode(digest(convert_to(source_text, 'UTF8'::name), 'sha256'::text), 'hex'::text) = source_sha256));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_check1" CHECK ((jsonb_array_length(chunks) = (jsonb_array_length(fields) + 1)));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_chunks_check" CHECK ((jsonb_typeof(chunks) = 'array'::text));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_fields_check" CHECK ((jsonb_typeof(fields) = 'array'::text));
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_pkey" PRIMARY KEY (path);
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_source_sha256_check" CHECK ((source_sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE public.ll_form_drafts ADD CONSTRAINT "ll_form_drafts_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id);
ALTER TABLE public.ll_form_drafts ADD CONSTRAINT "ll_form_drafts_template_path_service_id_source_sha256_sour_fkey" FOREIGN KEY (template_path, service_id, source_sha256, source_integrity) REFERENCES ll_form_templates(path, service_id, source_sha256, integrity);
ALTER TABLE public.ll_form_revisions ADD CONSTRAINT "ll_form_revisions_draft_id_owner_id_fkey" FOREIGN KEY (draft_id, owner_id) REFERENCES ll_form_drafts(id, owner_id);
ALTER TABLE public.ll_form_templates ADD CONSTRAINT "ll_form_templates_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_services(service_id);
ALTER TABLE public.ll_operator_roles ADD CONSTRAINT "ll_operator_roles_approved_by_fkey" FOREIGN KEY (approved_by) REFERENCES auth.users(id);
ALTER TABLE public.ll_operator_roles ADD CONSTRAINT "ll_operator_roles_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_path_fkey" FOREIGN KEY (path) REFERENCES ll_public_control_index(path);
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_release_key_fkey" FOREIGN KEY (release_key) REFERENCES ll_public_release_receipts(release_key);
ALTER TABLE public.ll_public_control_library ADD CONSTRAINT "ll_public_control_library_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_public_service_inventory(service_id);
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_path_fkey" FOREIGN KEY (path) REFERENCES ll_public_form_index(path);
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_release_key_fkey" FOREIGN KEY (release_key) REFERENCES ll_public_release_receipts(release_key);
ALTER TABLE public.ll_public_form_library ADD CONSTRAINT "ll_public_form_library_service_id_fkey" FOREIGN KEY (service_id) REFERENCES ll_public_service_inventory(service_id);
ALTER TABLE public.ll_operator_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_form_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_form_templates FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_form_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_form_drafts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_form_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_form_revisions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_form_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_form_library FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_control_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ll_public_control_library FORCE ROW LEVEL SECURITY;
CREATE POLICY "operator_owner_insert" ON public.ll_form_drafts FOR INSERT TO authenticated WITH CHECK (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (EXISTS ( SELECT 1
   FROM ll_operator_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (owner_id = ( SELECT auth.uid() AS uid))));
CREATE POLICY "operator_owner_read" ON public.ll_form_drafts FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (EXISTS ( SELECT 1
   FROM ll_operator_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (owner_id = ( SELECT auth.uid() AS uid))));
CREATE POLICY "released_template_owner_insert" ON public.ll_form_drafts FOR INSERT TO authenticated WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'email'::text), ''::text) <> ''::text) AND (EXISTS ( SELECT 1
   FROM ll_public_form_library p
  WHERE ((p.path = ll_form_drafts.template_path) AND (p.service_id = ll_form_drafts.service_id) AND (p.source_sha256 = ll_form_drafts.source_sha256))))));
CREATE POLICY "released_template_owner_read" ON public.ll_form_drafts FOR SELECT TO authenticated USING (((owner_id = ( SELECT auth.uid() AS uid)) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'email'::text), ''::text) <> ''::text)));
CREATE POLICY "operator_owner_insert" ON public.ll_form_revisions FOR INSERT TO authenticated WITH CHECK (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (EXISTS ( SELECT 1
   FROM ll_operator_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (owner_id = ( SELECT auth.uid() AS uid))));
CREATE POLICY "operator_owner_read" ON public.ll_form_revisions FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (EXISTS ( SELECT 1
   FROM ll_operator_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (owner_id = ( SELECT auth.uid() AS uid))));
CREATE POLICY "released_template_owner_insert" ON public.ll_form_revisions FOR INSERT TO authenticated WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'email'::text), ''::text) <> ''::text)));
CREATE POLICY "released_template_owner_read" ON public.ll_form_revisions FOR SELECT TO authenticated USING (((owner_id = ( SELECT auth.uid() AS uid)) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'email'::text), ''::text) <> ''::text)));
CREATE POLICY "operator_read" ON public.ll_form_templates FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) IS NOT NULL) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text) AND (EXISTS ( SELECT 1
   FROM ll_operator_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text))))));
CREATE POLICY "ll_operator_roles_select_own" ON public.ll_operator_roles FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND (COALESCE((( SELECT auth.jwt() AS jwt) ->> 'is_anonymous'::text), 'false'::text) = 'false'::text)));
CREATE POLICY "public_read" ON public.ll_public_control_library FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "public_read" ON public.ll_public_form_library FOR SELECT TO anon,authenticated USING (true);
GRANT INSERT ("id") ON public.ll_form_drafts TO authenticated;
GRANT INSERT ("owner_id") ON public.ll_form_drafts TO authenticated;
GRANT INSERT ("service_id") ON public.ll_form_drafts TO authenticated;
GRANT INSERT ("source_sha256") ON public.ll_form_drafts TO authenticated;
GRANT INSERT ("template_path") ON public.ll_form_drafts TO authenticated;
GRANT SELECT ON public.ll_form_drafts TO authenticated;
GRANT INSERT ("control_states") ON public.ll_form_revisions TO authenticated;
GRANT INSERT ("draft_id") ON public.ll_form_revisions TO authenticated;
GRANT INSERT ("field_values") ON public.ll_form_revisions TO authenticated;
GRANT INSERT ("owner_id") ON public.ll_form_revisions TO authenticated;
GRANT INSERT ("version") ON public.ll_form_revisions TO authenticated;
GRANT SELECT ON public.ll_form_revisions TO authenticated;
GRANT SELECT ON public.ll_form_templates TO authenticated;
GRANT SELECT ON public.ll_operator_roles TO authenticated;
GRANT SELECT ON public.ll_public_control_library TO anon;
GRANT SELECT ON public.ll_public_control_library TO authenticated;
GRANT SELECT ON public.ll_public_form_library TO anon;
GRANT SELECT ON public.ll_public_form_library TO authenticated;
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
   CASE WHEN nullif(btrim(NEW.field_values->>(f.value->>'id')),'') IS NULL THEN f.value->>'source' ELSE NEW.field_values->>(f.value->>'id') END;
 END LOOP;
 rendered:=rendered||(t.chunks->>jsonb_array_length(t.fields));
 IF rendered IS NULL OR octet_length(rendered)>4000000 THEN RAISE EXCEPTION 'draft size or template invalid'; END IF;
 NEW.rendered_text:=rendered; NEW.rendered_sha256:=encode(extensions.digest(convert_to(rendered,'UTF8'),'sha256'),'hex');
 RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.ll_save_released_form_revision(p_draft_id uuid, p_expected_version integer, p_template_path text, p_service_id text, p_source_sha256 text, p_field_values jsonb, p_control_states jsonb)
 RETURNS TABLE(draft_id uuid, version integer, rendered_text text, rendered_sha256 text)
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE own uuid:=auth.uid(); k uuid; result public.ll_form_revisions%ROWTYPE; existing public.ll_form_drafts%ROWTYPE;
BEGIN
 IF own IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false')<>'false' OR coalesce(auth.jwt()->>'email','')='' THEN RAISE EXCEPTION 'authenticated account required'; END IF;
 IF p_expected_version IS NULL OR p_expected_version<0 OR p_expected_version>=2147483647 THEN RAISE EXCEPTION 'invalid revision'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ll_public_form_library p WHERE p.path=p_template_path AND p.service_id=p_service_id AND p.source_sha256=p_source_sha256) THEN RAISE EXCEPTION 'released source required'; END IF;
 IF p_draft_id IS NULL THEN
  IF p_expected_version<>0 THEN RAISE EXCEPTION 'invalid initial revision'; END IF;
  k:=gen_random_uuid();
  INSERT INTO public.ll_form_drafts(id,owner_id,template_path,service_id,source_sha256) VALUES(k,own,p_template_path,p_service_id,p_source_sha256);
 ELSE
  k:=p_draft_id;
  SELECT d.* INTO STRICT existing FROM public.ll_form_drafts d WHERE d.id=k AND d.owner_id=own;
  IF existing.template_path IS DISTINCT FROM p_template_path OR existing.service_id IS DISTINCT FROM p_service_id OR existing.source_sha256 IS DISTINCT FROM p_source_sha256 THEN RAISE EXCEPTION 'source binding mismatch'; END IF;
 END IF;
 INSERT INTO public.ll_form_revisions(draft_id,owner_id,version,field_values,control_states)
 VALUES(k,own,p_expected_version+1,p_field_values,p_control_states) RETURNING * INTO result;
 RETURN QUERY SELECT result.draft_id,result.version,result.rendered_text,result.rendered_sha256;
END $function$;
CREATE TRIGGER ll_form_revision_guard BEFORE INSERT ON public.ll_form_revisions FOR EACH ROW EXECUTE FUNCTION llx_internal.prepare_form_revision();
REVOKE ALL ON FUNCTION llx_internal.prepare_form_revision() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION llx_internal.prepare_form_revision() TO authenticated;
REVOKE ALL ON FUNCTION public.ll_save_released_form_revision(uuid,integer,text,text,text,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ll_save_released_form_revision(uuid,integer,text,text,text,jsonb,jsonb) TO authenticated;
