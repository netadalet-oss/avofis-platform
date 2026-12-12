-- Existing acceptance fixture has synthetic intake records. No outbound network.
INSERT INTO avofis_intake_private.offer_notices(intake_id,event,event_key,channel,recipient,subject,body)
SELECT id,'WELCOME','scheduler-email-fixture','email','scheduler@example.invalid','Fixture','Fixture message' FROM public.avofis_intake ORDER BY id LIMIT 1;
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=0,'missing Vault gates no dispatch');
INSERT INTO vault.decrypted_secrets VALUES('avofis_notice_cron_secret',repeat('x',48)),('avofis_notice_scheduler_jwt','eyJfixture.fixture.fixture');
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=0,'no channel activation no dispatch');
INSERT INTO vault.decrypted_secrets VALUES('avofis_notice_schedule_email','true');
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=1,'email queued exactly once per run');
SELECT public.check_true((SELECT count(*)=1 AND bool_and(url='https://akigckpsktdxudumiwvm.supabase.co/functions/v1/avofis-offer-email-delivery' AND body='{}'::jsonb AND headers->>'x-avofis-notice-channel'='email' AND timeout_ms=45000) FROM net.requests),'fixed URL empty body bounded request');
INSERT INTO vault.decrypted_secrets VALUES('avofis_notice_cron_secret',repeat('y',48));
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=0,'duplicate secret fails closed');
SET ROLE authenticated;
SELECT public.expect_denied($q$SELECT avofis_intake_private.dispatch_notice_queue()$q$,'customer cannot invoke scheduler');
RESET ROLE;
SELECT public.check_true((SELECT count(*) FROM net.requests)=1,'no extra requests');
