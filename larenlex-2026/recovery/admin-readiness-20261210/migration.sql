-- Additive, administrator-owned preparation drafts. No activation fields, no secrets, no external calls.
CREATE TABLE public.avofis_readiness_drafts(
 owner_id uuid NOT NULL,
 field_key text NOT NULL,
 value text NOT NULL DEFAULT '',
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(owner_id,field_key),
 CHECK(length(value)<=180 AND value !~ '[[:cntrl:]]' AND value !~* '(^|[^a-z0-9_])([srp]k_(live|test)_|whsec_|sb_secret_)|postgres(ql)?://|-----BEGIN |Bearer[[:space:]]+|eyJ[A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.]'),
 CHECK(CASE
   WHEN field_key IN ('stripe_account','stripe_api_key','stripe_webhook','stripe_tax','neon_runtime','supabase_auth','java_runtime','institution_api','email_provider','android_sign','play_console','backup_restore','missing_sources','legal_acceptance','admin_users','admin_roles','admin_media','admin_forum','admin_cases','admin_statutes','admin_careers','admin_notifications','admin_analytics','admin_menus','m01','m02','m03','m04','m05','m06','m07','m08','m09','m10','m11','m12','m13','m14','m15','m16','m17','m18','m19','m20','m21','m22','m23','m24','m25') THEN value IN ('','missing','working','prepared','review')
   WHEN field_key IN ('company_name','company_street','company_postcode','company_city') THEN true
   WHEN field_key='company_country' THEN value IN ('','NL','DE','BE','TR','other')
   WHEN field_key='kvk_state' THEN value IN ('','unknown','not_registered','registered')
   WHEN field_key='kvk_number' THEN value ~ '^([0-9]{8})?$'
   WHEN field_key='vat_state' THEN value IN ('','unknown','liable','exempt')
   ELSE false END)
);
ALTER TABLE public.avofis_readiness_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avofis_readiness_drafts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.avofis_readiness_drafts FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.avofis_readiness_drafts TO authenticated;
GRANT INSERT(owner_id,field_key,value),UPDATE(value) ON public.avofis_readiness_drafts TO authenticated;
CREATE POLICY readiness_own_admin_read ON public.avofis_readiness_drafts FOR SELECT TO authenticated
 USING(owner_id=(SELECT auth.uid()) AND (SELECT auth.jwt()->>'aal')='aal2' AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false' AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role IN ('admin','super_admin')));
CREATE POLICY readiness_own_admin_insert ON public.avofis_readiness_drafts FOR INSERT TO authenticated
 WITH CHECK(owner_id=(SELECT auth.uid()) AND (SELECT auth.jwt()->>'aal')='aal2' AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false' AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role IN ('admin','super_admin')));
CREATE POLICY readiness_own_admin_update ON public.avofis_readiness_drafts FOR UPDATE TO authenticated
 USING(owner_id=(SELECT auth.uid()) AND (SELECT auth.jwt()->>'aal')='aal2' AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false' AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role IN ('admin','super_admin')))
 WITH CHECK(owner_id=(SELECT auth.uid()) AND (SELECT auth.jwt()->>'aal')='aal2' AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false' AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role IN ('admin','super_admin')));
CREATE FUNCTION avofis_private.readiness_revision() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
BEGIN
 IF NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.field_key IS DISTINCT FROM OLD.field_key THEN RAISE EXCEPTION 'immutable identity'; END IF;
 IF NEW.value IS DISTINCT FROM OLD.value THEN NEW.revision:=OLD.revision+1;NEW.updated_at:=clock_timestamp(); ELSE NEW.revision:=OLD.revision;NEW.updated_at:=OLD.updated_at; END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION avofis_private.readiness_revision() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER avofis_readiness_revision BEFORE UPDATE ON public.avofis_readiness_drafts FOR EACH ROW EXECUTE FUNCTION avofis_private.readiness_revision();
