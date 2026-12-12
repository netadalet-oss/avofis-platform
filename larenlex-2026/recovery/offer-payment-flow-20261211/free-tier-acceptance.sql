-- Disposable fixture: cap rejects attempts, does not consume any queue record.
INSERT INTO avofis_intake_private.free_email_budget VALUES((clock_timestamp() AT TIME ZONE 'UTC')::date,60);
SET ROLE service_role;
SELECT public.check_true((SELECT count(*) FROM public.avofis_offer_email_notice_lease(gen_random_uuid()))=0,'free daily email cap blocks all worker leases');
RESET ROLE;
SELECT public.check_true(avofis_intake_private.dispatch_notice_queue()=0,'free daily cap prevents scheduler request');
SELECT public.check_true(NOT has_table_privilege('authenticated','avofis_intake_private.free_email_budget','UPDATE'),'customer cannot alter budget');
-- Fresh verified email notice ensures a real lease can reserve the last free slot.
UPDATE avofis_intake_private.free_email_budget SET attempts=59;
INSERT INTO avofis_intake_private.offer_notices(intake_id,event,event_key,channel,recipient,subject,body)
SELECT i.id,'WELCOME','free-budget-fixture','email',u.email,'Fixture','Fixture message' FROM public.avofis_intake i JOIN auth.users u ON u.id=i.owner_id WHERE u.email_confirmed_at IS NOT NULL AND u.email IS NOT NULL ORDER BY i.id LIMIT 1;
SET ROLE service_role;
SELECT public.check_true((SELECT count(*) FROM public.avofis_offer_email_notice_lease(gen_random_uuid()))=1,'last free slot leases exactly one notice');
SELECT public.check_true((SELECT count(*) FROM public.avofis_offer_email_notice_lease(gen_random_uuid()))=0,'further lease blocked at cap');
RESET ROLE;
SELECT public.check_true((SELECT attempts FROM avofis_intake_private.free_email_budget)=60,'budget counts reserved attempts including retries');
