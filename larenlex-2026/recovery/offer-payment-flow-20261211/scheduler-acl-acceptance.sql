-- Existing acceptance tests left duplicated gate; use a distinct fixture reset.
DELETE FROM vault.decrypted_secrets WHERE name='avofis_notice_cron_secret' AND decrypted_secret=repeat('y',48);
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=1,'private pg_net ACL allows configured scheduler in isolated fixture');
GRANT USAGE ON SCHEMA net TO authenticated;
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=0,'customer net schema access blocks scheduler');
REVOKE USAGE ON SCHEMA net FROM authenticated;
GRANT SELECT ON net.http_request_queue TO anon;
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=0,'public request headers access blocks scheduler');
REVOKE SELECT ON net.http_request_queue FROM anon;
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=1,'restricted network gate restores fixture dispatch');
