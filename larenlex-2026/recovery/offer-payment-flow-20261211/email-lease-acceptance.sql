-- Runs after the full isolated offer workflow fixture.
-- The old fixture leased a notice before the email-specific worker existed. Preserve and fail closed on unknown attempts.
UPDATE avofis_intake_private.offer_notices SET lease_until=clock_timestamp()-interval '1 minute' WHERE status='SENDING';
INSERT INTO avofis_intake_private.offer_notices(intake_id,event,event_key,channel,recipient,subject,body,created_at)
VALUES
('00000000-0000-4000-8000-000000000099','REPLY','fixture-invalid','email','changed@example.invalid','Fixture','Stale contact',now()-interval '3 days'),
('00000000-0000-4000-8000-000000000099','OFFER','decision-0','email','fixture@example.invalid','Fixture','Stale offer',now()-interval '2 days'),
('00000000-0000-4000-8000-000000000099','REPLY','fixture-new','email','fixture@example.invalid','Fixture','Current verified contact',now()-interval '1 day');
SET ROLE authenticated;
SELECT public.expect_denied($q$SELECT * FROM public.avofis_offer_email_notice_lease(gen_random_uuid())$q$,'customer cannot lease email');
RESET ROLE;
SET ROLE service_role;
SELECT job_id AS leased,channel AS leased_channel FROM public.avofis_offer_email_notice_lease('00000000-0000-4000-8000-000000000088') \gset
SELECT public.check_true(:'leased_channel'='email','email-only lease');
SELECT public.check_true(NOT public.avofis_offer_email_notice_complete(:'leased','00000000-0000-4000-8000-000000000089','fixture-provider'),'wrong lease cannot complete');
SELECT public.check_true(public.avofis_offer_email_notice_complete(:'leased','00000000-0000-4000-8000-000000000088','fixture-provider'),'matching active lease accepts provider ID');
RESET ROLE;
SELECT public.check_true((SELECT status='PROVIDER_ACCEPTED' FROM avofis_intake_private.offer_notices WHERE event_key='fixture-new'),'provider acceptance stored on exact notice');
SELECT public.check_true((SELECT count(*) FROM avofis_intake_private.offer_notices WHERE event_key IN ('fixture-invalid','decision-0') AND status='FAILED')=2,'stale contact and superseded offer rejected');
SELECT public.check_true((SELECT count(*) FROM avofis_intake_private.offer_notices WHERE channel='sms' AND attempts=0)=2,'phone notices remain untouched');
UPDATE avofis_intake_private.offer_notices SET attempts=1,first_email_attempt_at=clock_timestamp()-interval '21 hours',status='PENDING',lease=NULL,lease_until=NULL WHERE channel='email' AND status='PENDING';
SET ROLE service_role;
SELECT public.check_true((SELECT count(*) FROM public.avofis_offer_email_notice_lease(gen_random_uuid()))=0,'outside retry horizon no email lease');
RESET ROLE;
