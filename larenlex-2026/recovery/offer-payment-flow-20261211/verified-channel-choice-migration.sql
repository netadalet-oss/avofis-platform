-- Restore choice, never bypass confirmed-account requirement or spending policy.
CREATE OR REPLACE FUNCTION avofis_intake_private.verified_customer() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT auth.uid() IS NOT NULL AND COALESCE(auth.jwt()->>'is_anonymous','false')='false'
 AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=auth.uid() AND u.is_anonymous IS FALSE AND
 ((u.email_confirmed_at IS NOT NULL AND nullif(btrim(u.email),'') IS NOT NULL)
 OR (u.phone_confirmed_at IS NOT NULL AND nullif(btrim(u.phone),'') IS NOT NULL)))
$fn$;
CREATE FUNCTION avofis_intake_private.phone_delivery_authorized(p_channel text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT p_channel IN ('sms','whatsapp') AND count(*)=1 AND coalesce(bool_and(decrypted_secret='true'),false)
 FROM vault.decrypted_secrets WHERE name='avofis_notice_schedule_'||p_channel
$fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.phone_delivery_authorized(text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.avofis_phone_notice_preference(p_channel text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE dest text; h bytea;
BEGIN
 IF NOT avofis_intake_private.verified_customer() OR p_channel IS NULL OR p_channel NOT IN ('none','sms','whatsapp') THEN RETURN false;END IF;
 IF p_channel<>'none' THEN
 SELECT u.phone INTO dest FROM auth.users u WHERE u.id=auth.uid() AND u.phone_confirmed_at IS NOT NULL AND u.phone ~ '^\+[1-9][0-9]{7,14}$';
 IF dest IS NULL THEN RETURN false;END IF;
 h:=sha256(convert_to(dest,'UTF8'));
 END IF;
 INSERT INTO avofis_intake_private.phone_notice_preference(owner_id,channel,phone_hash) VALUES(auth.uid(),p_channel,h)
 ON CONFLICT(owner_id) DO UPDATE SET channel=EXCLUDED.channel,phone_hash=EXCLUDED.phone_hash,changed_at=clock_timestamp();
 INSERT INTO avofis_intake_private.phone_notice_preference_audit(owner_id,channel,phone_hash) VALUES(auth.uid(),p_channel,h);
 RETURN true;
END $fn$;
CREATE OR REPLACE FUNCTION public.avofis_offer_phone_notice_lease(p_lease uuid,p_channel text) RETURNS TABLE(job_id uuid,channel text,recipient text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF p_lease IS NULL OR p_channel IS NULL OR p_channel NOT IN ('sms','whatsapp') THEN RAISE EXCEPTION 'invalid lease';END IF;
 -- Preference is not authorization to incur a provider fee. Require a separately approved channel gate.
 IF NOT avofis_intake_private.phone_delivery_authorized(p_channel) THEN RETURN;END IF;
 -- No automatic retry of any previous attempt; ambiguous sends need operator reconciliation.
 UPDATE avofis_intake_private.offer_notices n SET status='FAILED',lease=NULL,lease_until=NULL
 WHERE n.channel IN ('sms','whatsapp') AND n.status IN ('PENDING','SENDING')
 AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())
 AND (n.attempts>0 OR NOT EXISTS(SELECT 1 FROM public.avofis_intake i JOIN auth.users u ON u.id=i.owner_id WHERE i.id=n.intake_id AND u.phone_confirmed_at IS NOT NULL AND u.phone=n.recipient AND (u.email_confirmed_at IS NULL OR nullif(u.email,'') IS NULL))
 OR (n.event IN ('OFFER','REJECTED') AND EXISTS(SELECT 1 FROM avofis_intake_private.offer_flow f WHERE f.intake_id=n.intake_id AND n.event_key<>('decision-'||f.offer_version::text))));
 RETURN QUERY WITH picked AS (
 SELECT n.id FROM avofis_intake_private.offer_notices n
 JOIN public.avofis_intake i ON i.id=n.intake_id JOIN auth.users u ON u.id=i.owner_id
 JOIN avofis_intake_private.phone_notice_preference p ON p.owner_id=i.owner_id
 WHERE n.channel IN ('sms','whatsapp') AND n.status='PENDING' AND n.attempts=0 AND n.lease IS NULL
 AND u.phone_confirmed_at IS NOT NULL AND u.phone=n.recipient AND (u.email_confirmed_at IS NULL OR nullif(u.email,'') IS NULL)
 AND p.channel=p_channel AND p.phone_hash=sha256(convert_to(u.phone,'UTF8'))
 AND NOT (n.event IN ('OFFER','REJECTED') AND EXISTS(SELECT 1 FROM avofis_intake_private.offer_flow f WHERE f.intake_id=n.intake_id AND n.event_key<>('decision-'||f.offer_version::text)))
 ORDER BY n.created_at,n.id FOR UPDATE OF n SKIP LOCKED LIMIT 1
 )
 UPDATE avofis_intake_private.offer_notices n SET channel=p_channel,status='SENDING',attempts=1,lease=p_lease,lease_until=clock_timestamp()+interval '2 minutes'
 FROM picked WHERE n.id=picked.id RETURNING n.id,n.channel,n.recipient;
END $fn$;
CREATE OR REPLACE FUNCTION public.avofis_offer_phone_notice_recheck(p_id uuid,p_lease uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT EXISTS(SELECT 1 FROM avofis_intake_private.offer_notices n JOIN public.avofis_intake i ON i.id=n.intake_id JOIN auth.users u ON u.id=i.owner_id JOIN avofis_intake_private.phone_notice_preference p ON p.owner_id=i.owner_id
 WHERE n.id=p_id AND n.lease=p_lease AND n.status='SENDING' AND n.lease_until>now() AND n.channel IN ('sms','whatsapp') AND avofis_intake_private.phone_delivery_authorized(n.channel) AND p.channel=n.channel AND u.phone_confirmed_at IS NOT NULL AND u.phone=n.recipient AND p.phone_hash=sha256(convert_to(u.phone,'UTF8')) AND (u.email_confirmed_at IS NULL OR nullif(u.email,'') IS NULL)
 AND NOT (n.event IN ('OFFER','REJECTED') AND EXISTS(SELECT 1 FROM avofis_intake_private.offer_flow f WHERE f.intake_id=n.intake_id AND n.event_key<>('decision-'||f.offer_version::text))))
$fn$;
