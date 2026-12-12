CREATE FUNCTION public.avofis_scheduler_configured() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT (SELECT count(*)=1 AND coalesce(bool_and(decrypted_secret ~ '^[0-9a-f]{64}$'),false) FROM vault.decrypted_secrets WHERE name='avofis_notice_cron_secret')
 AND (SELECT count(*)=1 AND coalesce(bool_and(length(decrypted_secret)<=4096 AND decrypted_secret ~ '^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),false) FROM vault.decrypted_secrets WHERE name='avofis_notice_scheduler_jwt')
 AND EXISTS(SELECT 1 FROM cron.job WHERE jobname='avofis-notice-dispatch-v1' AND active)
 AND NOT EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) r(role_name) WHERE has_schema_privilege(r.role_name,'avofis_notice_http','USAGE') OR has_schema_privilege(r.role_name,'avofis_notice_http','CREATE'))
$fn$;
REVOKE ALL ON FUNCTION public.avofis_scheduler_configured() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_scheduler_configured() TO service_role;
