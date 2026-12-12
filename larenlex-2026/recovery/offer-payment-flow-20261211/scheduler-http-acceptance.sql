-- Fixture secrets only. No deletion from any live database.
UPDATE vault.decrypted_secrets SET decrypted_secret=repeat('a',64) WHERE name='avofis_notice_cron_secret';
SELECT public.check_true(public.avofis_scheduler_gate(encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex')),'exact scheduler digest accepted');
SELECT public.check_true(NOT public.avofis_scheduler_gate(repeat('b',64)),'wrong scheduler digest rejected');
SELECT public.check_true(avofis_intake_private.scheduler_https('probe')=204,'private synchronous probe succeeds');
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=1,'configured email dispatch via private HTTP');
SELECT public.check_true((SELECT count(*)=2 AND bool_and(uri='https://akigckpsktdxudumiwvm.supabase.co/functions/v1/avofis-scheduler-delivery') FROM avofis_notice_http.calls),'fixed private endpoint only');
GRANT USAGE ON SCHEMA avofis_notice_http TO authenticated;
SELECT public.check_true(avofis_intake_private.scheduler_https('probe')=0,'unsafe private schema blocks all network requests');
REVOKE USAGE ON SCHEMA avofis_notice_http FROM authenticated;
SET ROLE authenticated;
SELECT public.expect_denied($q$SELECT public.avofis_scheduler_gate(repeat('a',64))$q$,'customer cannot invoke digest verifier');
SELECT public.expect_denied($q$SELECT avofis_intake_private.scheduler_https('probe')$q$,'customer cannot invoke direct transport');
RESET ROLE;
