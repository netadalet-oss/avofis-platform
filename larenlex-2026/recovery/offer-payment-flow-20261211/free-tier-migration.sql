-- User requires a non-expiring free tier, no paid/trial-only production delivery.
CREATE TABLE avofis_intake_private.free_email_budget(day date PRIMARY KEY, attempts integer NOT NULL CHECK(attempts BETWEEN 0 AND 60));
ALTER TABLE avofis_intake_private.free_email_budget ENABLE ROW LEVEL SECURITY;
ALTER TABLE avofis_intake_private.free_email_budget FORCE ROW LEVEL SECURITY;
REVOKE ALL ON avofis_intake_private.free_email_budget FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.avofis_offer_email_notice_lease(p_lease uuid) RETURNS TABLE(job_id uuid,channel text,recipient text,subject text,body text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE budget_day date:=(clock_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
 IF p_lease IS NULL THEN RAISE EXCEPTION 'invalid lease'; END IF;
 -- One shared budget for all email workers, including retries. Reserve remaining provider quota for Auth.
 PERFORM pg_advisory_xact_lock(722692126,20261213);
 IF coalesce((SELECT attempts FROM avofis_intake_private.free_email_budget WHERE day=budget_day),0)>=60 THEN RETURN; END IF;
 -- Never retry an older unknown provider attempt or retry beyond the bounded email idempotency window.
 UPDATE avofis_intake_private.offer_notices n SET status='FAILED',lease=NULL,lease_until=NULL
 WHERE n.channel='email' AND n.status IN ('PENDING','SENDING')
 AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())
 AND (n.attempts>=5 OR (n.attempts>0 AND n.first_email_attempt_at IS NULL)
 OR n.first_email_attempt_at<=clock_timestamp()-interval '20 hours'
 OR NOT EXISTS(SELECT 1 FROM public.avofis_intake i JOIN auth.users u ON u.id=i.owner_id WHERE i.id=n.intake_id AND u.email_confirmed_at IS NOT NULL AND u.email=n.recipient)
 OR (n.event IN ('OFFER','REJECTED') AND EXISTS(SELECT 1 FROM avofis_intake_private.offer_flow f WHERE f.intake_id=n.intake_id AND n.event_key<>('decision-'||f.offer_version::text))));
 RETURN QUERY WITH picked AS (
 SELECT n.id FROM avofis_intake_private.offer_notices n
 JOIN public.avofis_intake i ON i.id=n.intake_id JOIN auth.users u ON u.id=i.owner_id
 WHERE n.channel='email' AND n.status IN ('PENDING','SENDING') AND n.attempts<5
 AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())
 AND ((n.attempts=0 AND n.first_email_attempt_at IS NULL) OR n.first_email_attempt_at>clock_timestamp()-interval '20 hours')
 AND u.email_confirmed_at IS NOT NULL AND u.email=n.recipient
 AND NOT (n.event IN ('OFFER','REJECTED') AND EXISTS(SELECT 1 FROM avofis_intake_private.offer_flow f WHERE f.intake_id=n.intake_id AND n.event_key<>('decision-'||f.offer_version::text)))
 ORDER BY n.created_at,n.id FOR UPDATE OF n SKIP LOCKED LIMIT 1
 )
 UPDATE avofis_intake_private.offer_notices n SET status='SENDING',attempts=n.attempts+1,first_email_attempt_at=coalesce(n.first_email_attempt_at,clock_timestamp()),lease=p_lease,lease_until=clock_timestamp()+interval '2 minutes'
 FROM picked WHERE n.id=picked.id RETURNING n.id,n.channel,n.recipient,n.subject,n.body;
 IF FOUND THEN
   INSERT INTO avofis_intake_private.free_email_budget(day,attempts) VALUES(budget_day,1)
   ON CONFLICT(day) DO UPDATE SET attempts=avofis_intake_private.free_email_budget.attempts+1;
 END IF;
END $fn$;

REVOKE ALL ON FUNCTION public.avofis_offer_email_notice_lease(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_offer_email_notice_lease(uuid) TO service_role;
CREATE OR REPLACE FUNCTION avofis_intake_private.dispatch_notice_queue() RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE ch text; enabled boolean; completed integer:=0; code integer;
BEGIN
 IF NOT pg_try_advisory_xact_lock(722692126,20261212) THEN RETURN 0; END IF;
 FOREACH ch IN ARRAY ARRAY['email'] LOOP
   SELECT count(*)=1 AND coalesce(bool_and(decrypted_secret='true'),false) INTO enabled FROM vault.decrypted_secrets WHERE name='avofis_notice_schedule_'||ch;
   IF NOT enabled THEN CONTINUE; END IF;
   IF ch='email' THEN
      IF NOT EXISTS(SELECT 1 FROM avofis_intake_private.offer_notices n WHERE n.channel='email' AND n.status IN ('PENDING','SENDING') AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())) THEN CONTINUE; END IF;
   ELSE
      IF NOT EXISTS(SELECT 1 FROM avofis_intake_private.offer_notices n JOIN public.avofis_intake i ON i.id=n.intake_id JOIN avofis_intake_private.phone_notice_preference p ON p.owner_id=i.owner_id WHERE n.channel IN ('sms','whatsapp') AND p.channel=ch AND n.status IN ('PENDING','SENDING') AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())) THEN CONTINUE; END IF;
   END IF;
   IF coalesce((SELECT attempts FROM avofis_intake_private.free_email_budget WHERE day=(clock_timestamp() AT TIME ZONE 'UTC')::date),0)>=60 THEN CONTINUE; END IF;
   code:=avofis_intake_private.scheduler_https(ch);
   IF code=200 THEN completed:=completed+1;
   ELSE RAISE WARNING 'notice scheduler channel % HTTP status % (not delivery)',ch,code; END IF;
 END LOOP;
 RETURN completed;
END $fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.dispatch_notice_queue() FROM PUBLIC,anon,authenticated,service_role;

