-- Phone notifications: explicit channel consent, verified recipient, one attempt only.
CREATE TABLE avofis_intake_private.phone_notice_preference(
 owner_id uuid PRIMARY KEY REFERENCES auth.users(id),
 channel text NOT NULL CHECK(channel IN ('none','sms','whatsapp')),
 phone_hash bytea, changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((channel='none')=(phone_hash IS NULL))
);
CREATE TABLE avofis_intake_private.phone_notice_preference_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES auth.users(id),
 channel text NOT NULL CHECK(channel IN ('none','sms','whatsapp')),
 phone_hash bytea,changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE avofis_intake_private.phone_notice_preference ENABLE ROW LEVEL SECURITY;
ALTER TABLE avofis_intake_private.phone_notice_preference FORCE ROW LEVEL SECURITY;
ALTER TABLE avofis_intake_private.phone_notice_preference_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE avofis_intake_private.phone_notice_preference_audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON avofis_intake_private.phone_notice_preference,avofis_intake_private.phone_notice_preference_audit FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.avofis_phone_notice_preference(p_channel text) RETURNS boolean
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
CREATE FUNCTION public.avofis_phone_notice_my_preference() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT coalesce((SELECT p.channel FROM avofis_intake_private.phone_notice_preference p JOIN auth.users u ON u.id=p.owner_id
 WHERE p.owner_id=auth.uid() AND avofis_intake_private.verified_customer() AND u.phone_confirmed_at IS NOT NULL AND p.phone_hash=sha256(convert_to(u.phone,'UTF8'))),'none')
$fn$;
-- Supersede generic worker grant: use distinct channel leases only.
REVOKE EXECUTE ON FUNCTION public.avofis_offer_notice_lease(uuid),public.avofis_offer_notice_complete(uuid,uuid,text) FROM service_role;
CREATE FUNCTION public.avofis_offer_phone_notice_lease(p_lease uuid,p_channel text) RETURNS TABLE(job_id uuid,channel text,recipient text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF p_lease IS NULL OR p_channel IS NULL OR p_channel NOT IN ('sms','whatsapp') THEN RAISE EXCEPTION 'invalid lease';END IF;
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
CREATE FUNCTION public.avofis_offer_phone_notice_recheck(p_id uuid,p_lease uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT EXISTS(SELECT 1 FROM avofis_intake_private.offer_notices n JOIN public.avofis_intake i ON i.id=n.intake_id JOIN auth.users u ON u.id=i.owner_id JOIN avofis_intake_private.phone_notice_preference p ON p.owner_id=i.owner_id
 WHERE n.id=p_id AND n.lease=p_lease AND n.status='SENDING' AND n.lease_until>now() AND n.channel IN ('sms','whatsapp') AND p.channel=n.channel AND u.phone_confirmed_at IS NOT NULL AND u.phone=n.recipient AND p.phone_hash=sha256(convert_to(u.phone,'UTF8')) AND (u.email_confirmed_at IS NULL OR nullif(u.email,'') IS NULL)
 AND NOT (n.event IN ('OFFER','REJECTED') AND EXISTS(SELECT 1 FROM avofis_intake_private.offer_flow f WHERE f.intake_id=n.intake_id AND n.event_key<>('decision-'||f.offer_version::text))))
$fn$;
CREATE FUNCTION public.avofis_offer_phone_notice_complete(p_id uuid,p_lease uuid,p_provider text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF p_provider IS NULL OR p_provider !~ '^SM[0-9A-Fa-f]{32}$' THEN RETURN false;END IF;
 UPDATE avofis_intake_private.offer_notices SET status='PROVIDER_ACCEPTED',provider_id=p_provider,lease=NULL,lease_until=NULL WHERE id=p_id AND channel IN ('sms','whatsapp') AND lease=p_lease AND status='SENDING' AND lease_until>clock_timestamp();
 RETURN FOUND;
END $fn$;
REVOKE ALL ON FUNCTION public.avofis_phone_notice_preference(text),public.avofis_phone_notice_my_preference(),public.avofis_offer_phone_notice_lease(uuid,text),public.avofis_offer_phone_notice_recheck(uuid,uuid),public.avofis_offer_phone_notice_complete(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_phone_notice_preference(text),public.avofis_phone_notice_my_preference() TO authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_offer_phone_notice_lease(uuid,text),public.avofis_offer_phone_notice_recheck(uuid,uuid),public.avofis_offer_phone_notice_complete(uuid,uuid,text) TO service_role;
