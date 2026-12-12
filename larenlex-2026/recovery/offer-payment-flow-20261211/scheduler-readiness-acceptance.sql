SET ROLE service_role;
SELECT public.check_true(public.avofis_scheduler_configured(),'private Vault scheduler configured');
RESET ROLE;
SET ROLE authenticated;
SELECT public.expect_denied($q$SELECT public.avofis_scheduler_configured()$q$,'customer cannot invoke scheduler configuration verifier');
RESET ROLE;
UPDATE cron.job SET active=false;
SELECT public.check_true(NOT public.avofis_scheduler_configured(),'inactive cron reports false');
