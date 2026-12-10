-- Additive CMS audit migration; no customer content is copied.
CREATE SCHEMA avofis_private;
REVOKE ALL ON SCHEMA avofis_private FROM PUBLIC,anon,authenticated;
CREATE TABLE public.avofis_cms_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor_id uuid,
 actor_kind text NOT NULL CHECK(actor_kind IN ('ACCOUNT','SYSTEM')),
 target_table text NOT NULL CHECK(target_table IN ('pages','site_settings')),
 target_id uuid NOT NULL,
 action text NOT NULL CHECK(action='UPDATE'),
 before_sha256 text NOT NULL CHECK(before_sha256 ~ '^[0-9a-f]{64}$'),
 after_sha256 text NOT NULL CHECK(after_sha256 ~ '^[0-9a-f]{64}$'),
 CHECK((actor_kind='ACCOUNT')=(actor_id IS NOT NULL))
);
ALTER TABLE public.avofis_cms_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avofis_cms_audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.avofis_cms_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.avofis_cms_audit TO authenticated;
CREATE INDEX avofis_cms_audit_time_idx ON public.avofis_cms_audit(occurred_at DESC,id DESC);
CREATE POLICY avofis_cms_audit_admin_read ON public.avofis_cms_audit FOR SELECT TO authenticated
 USING ((SELECT auth.jwt()->>'aal')='aal2'
   AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false'
   AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role IN ('admin','super_admin')));
CREATE FUNCTION avofis_private.audit_cms_update() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 DECLARE b jsonb; a jsonb; actor uuid:=auth.uid();
 BEGIN
   IF TG_OP<>'UPDATE' OR TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME NOT IN ('pages','site_settings') THEN RAISE EXCEPTION 'invalid CMS audit trigger'; END IF;
   IF actor IS NOT NULL AND (
      coalesce(auth.jwt()->>'aal','')<>'aal2' OR coalesce(auth.jwt()->>'is_anonymous','false')<>'false'
      OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=actor AND p.role IN ('admin','super_admin'))
   ) THEN RAISE EXCEPTION 'CMS audit actor not authorized'; END IF;
   IF TG_TABLE_NAME='pages' THEN b:=OLD.content; a:=NEW.content;
   ELSE b:=OLD.value; a:=NEW.value; END IF;
   IF b IS NOT DISTINCT FROM a THEN RETURN NEW; END IF;
   INSERT INTO public.avofis_cms_audit(actor_id,actor_kind,target_table,target_id,action,before_sha256,after_sha256)
   VALUES(actor,CASE WHEN actor IS NULL THEN 'SYSTEM' ELSE 'ACCOUNT' END,TG_TABLE_NAME,NEW.id,'UPDATE',
     encode(sha256(convert_to(CASE WHEN b IS NULL THEN 'sql:null' ELSE 'json:'||b::text END,'UTF8')),'hex'),
     encode(sha256(convert_to(CASE WHEN a IS NULL THEN 'sql:null' ELSE 'json:'||a::text END,'UTF8')),'hex'));
   RETURN NEW;
 END $fn$;
REVOKE ALL ON FUNCTION avofis_private.audit_cms_update() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER avofis_audit_page_content AFTER UPDATE OF content ON public.pages FOR EACH ROW EXECUTE FUNCTION avofis_private.audit_cms_update();
CREATE TRIGGER avofis_audit_setting_value AFTER UPDATE OF value ON public.site_settings FOR EACH ROW EXECUTE FUNCTION avofis_private.audit_cms_update();
