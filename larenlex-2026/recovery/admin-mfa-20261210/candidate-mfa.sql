-- Apply only after admin MFA UI and isolated SQL tests have passed.
-- Keep existing permissive profile-role policies. Restrict, never widen.
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON public.profiles FROM anon,authenticated,PUBLIC;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON public.pages,public.site_settings FROM anon,PUBLIC;
REVOKE INSERT,DELETE,TRUNCATE ON public.pages,public.site_settings FROM authenticated;
CREATE POLICY llx_pages_admin_aal2 ON public.pages AS RESTRICTIVE FOR ALL TO anon,authenticated
 USING ((SELECT auth.jwt()->>'aal')='aal2' AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false')
 WITH CHECK ((SELECT auth.jwt()->>'aal')='aal2' AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false');
CREATE POLICY llx_settings_admin_aal2 ON public.site_settings AS RESTRICTIVE FOR ALL TO anon,authenticated
 USING ((SELECT auth.jwt()->>'aal')='aal2' AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false')
 WITH CHECK ((SELECT auth.jwt()->>'aal')='aal2' AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false');
