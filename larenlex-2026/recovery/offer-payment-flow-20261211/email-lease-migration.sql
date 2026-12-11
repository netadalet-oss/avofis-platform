-- Additive, service-only email queue lease. No real message delivery enabled.
ALTER TABLE avofis_intake_private.offer_notices ADD COLUMN first_email_attempt_at timestamptz;
CREATE FUNCTION public.avofis_offer_email_notice_lease(p_lease uuid) RETURNS TABLE(job_id uuid,channel text,recipient text,subject text,body text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF p_lease IS NULL THEN RAISE EXCEPTION 'invalid lease'; END IF;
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
END $fn$;
CREATE FUNCTION public.avofis_offer_email_notice_complete(p_id uuid,p_lease uuid,p_provider text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF p_provider IS NULL OR length(p_provider) NOT BETWEEN 1 AND 180 THEN RETURN false; END IF;
 UPDATE avofis_intake_private.offer_notices SET status='PROVIDER_ACCEPTED',provider_id=p_provider,lease=NULL,lease_until=NULL
 WHERE id=p_id AND channel='email' AND lease=p_lease AND status='SENDING' AND lease_until>clock_timestamp() AND first_email_attempt_at IS NOT NULL;
 RETURN FOUND;
END $fn$;
REVOKE ALL ON FUNCTION public.avofis_offer_email_notice_lease(uuid),public.avofis_offer_email_notice_complete(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_offer_email_notice_lease(uuid),public.avofis_offer_email_notice_complete(uuid,uuid,text) TO service_role;
