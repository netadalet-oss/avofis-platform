-- Additive candidate. Initial submission only through a trusted, abuse-protected server.
CREATE SCHEMA avofis_guest_private;
REVOKE ALL ON SCHEMA avofis_guest_private FROM PUBLIC,anon,authenticated;
CREATE TABLE avofis_guest_private.requests(
 id uuid PRIMARY KEY,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 email text NOT NULL CHECK(length(email)<=254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 module_code text NOT NULL CHECK(module_code IN ('M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12','M13','M16','M17','M18','M19','M20','M21','M22','M24')),
 subject text NOT NULL CHECK(length(btrim(subject)) BETWEEN 3 AND 180),
 summary text NOT NULL CHECK(length(btrim(summary)) BETWEEN 10 AND 2000),
 state text NOT NULL DEFAULT 'RECEIVED' CHECK(state IN ('RECEIVED','INVITED','FORM_ACCEPTED','PAID','CLAIMED')),
 approved_by uuid, approved_at timestamptz,
 amount_cents integer CHECK(amount_cents BETWEEN 1 AND 100000000),
 currency text NOT NULL DEFAULT 'eur' CHECK(currency='eur'),
 scope text CHECK(length(scope) BETWEEN 10 AND 4000),
 invite_hash bytea UNIQUE, invite_expires timestamptz,
 form_name text CHECK(length(btrim(form_name)) BETWEEN 2 AND 180),
 form_details text CHECK(length(btrim(form_details)) BETWEEN 10 AND 4000),
 form_accepted_at timestamptz,
 case_number text UNIQUE CHECK(case_number ~ '^AV-[0-9A-F]{24}$'),
 claim_hash bytea UNIQUE, claim_expires timestamptz,
 claimed_by uuid REFERENCES auth.users(id),
 CHECK(state='RECEIVED' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL AND amount_cents IS NOT NULL AND scope IS NOT NULL)),
 CHECK(state NOT IN ('FORM_ACCEPTED','PAID','CLAIMED') OR (form_accepted_at IS NOT NULL AND form_name IS NOT NULL AND form_details IS NOT NULL AND invite_hash IS NOT NULL AND invite_expires IS NOT NULL)),
 CHECK(state NOT IN ('PAID','CLAIMED') OR case_number IS NOT NULL),
 CHECK(state<>'CLAIMED' OR claimed_by IS NOT NULL)
);
CREATE INDEX guest_email_day ON avofis_guest_private.requests(email,created_at);
CREATE INDEX guest_created ON avofis_guest_private.requests(created_at DESC);
CREATE TABLE avofis_guest_private.outbox(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), request_id uuid NOT NULL REFERENCES avofis_guest_private.requests(id),
 event text NOT NULL CHECK(event IN ('RECEIPT','INVITATION','TRACKING')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SENDING','PROVIDER_ACCEPTED','DELIVERED','FAILED')),
 lease_id uuid,lease_until timestamptz,attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),sealed_token text CHECK(length(sealed_token)<=512),provider_id text CHECK(length(provider_id)<=180),accepted_at timestamptz,
 UNIQUE(request_id,event)
);
CREATE TABLE avofis_guest_private.audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid NOT NULL REFERENCES avofis_guest_private.requests(id),
 action text NOT NULL CHECK(action IN ('RECEIVED','PREAPPROVED','FORM_ACCEPTED','CLAIMED')),actor uuid,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE avofis_guest_private.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE avofis_guest_private.requests FORCE ROW LEVEL SECURITY;
ALTER TABLE avofis_guest_private.outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE avofis_guest_private.outbox FORCE ROW LEVEL SECURITY;
ALTER TABLE avofis_guest_private.audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE avofis_guest_private.audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA avofis_guest_private FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.avofis_guest_submit(p_id uuid,p_email text,p_module text,p_subject text,p_summary text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE old avofis_guest_private.requests%ROWTYPE;em text:=lower(btrim(p_email));
BEGIN
 IF p_id IS NULL THEN RAISE EXCEPTION 'invalid request';END IF;
 -- Serializes the bounded daily quota and idempotent retry.
 PERFORM pg_advisory_xact_lock(679244021);
 SELECT * INTO old FROM avofis_guest_private.requests WHERE id=p_id;
 IF FOUND THEN
  IF old.email IS NOT DISTINCT FROM em AND old.module_code IS NOT DISTINCT FROM p_module AND old.subject IS NOT DISTINCT FROM btrim(p_subject) AND old.summary IS NOT DISTINCT FROM btrim(p_summary) THEN RETURN old.id; END IF;
  RAISE EXCEPTION 'request conflict' USING ERRCODE='23505';
 END IF;
 IF (SELECT count(*) FROM avofis_guest_private.requests WHERE created_at>clock_timestamp()-interval '24 hours')>=100 OR (SELECT count(*) FROM avofis_guest_private.requests WHERE email=em AND created_at>clock_timestamp()-interval '24 hours')>=3 THEN RAISE EXCEPTION 'rate limit' USING ERRCODE='54000';END IF;
 INSERT INTO avofis_guest_private.requests(id,email,module_code,subject,summary) VALUES(p_id,em,p_module,btrim(p_subject),btrim(p_summary));
 INSERT INTO avofis_guest_private.outbox(request_id,event) VALUES(p_id,'RECEIPT');
 INSERT INTO avofis_guest_private.audit(request_id,action) VALUES(p_id,'RECEIVED');
 RETURN p_id;
END $fn$;
CREATE FUNCTION public.avofis_guest_admin_list(p_offset integer DEFAULT 0) RETURNS TABLE(id uuid,created_at timestamptz,email text,module_code text,subject text,summary text,state text,amount_cents integer,scope text,form_name text,form_details text,case_number text,receipt_status text,invitation_status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RAISE EXCEPTION 'administrator MFA required' USING ERRCODE='42501';END IF;
 RETURN QUERY SELECT r.id,r.created_at,r.email,r.module_code,r.subject,r.summary,r.state,r.amount_cents,r.scope,r.form_name,r.form_details,r.case_number,
 (SELECT o.status FROM avofis_guest_private.outbox o WHERE o.request_id=r.id AND o.event='RECEIPT'),
 (SELECT o.status FROM avofis_guest_private.outbox o WHERE o.request_id=r.id AND o.event='INVITATION')
 FROM avofis_guest_private.requests r ORDER BY r.created_at DESC,r.id DESC LIMIT 50 OFFSET greatest(0,least(coalesce(p_offset,0),100000));
END $fn$;
CREATE FUNCTION public.avofis_guest_preapprove(p_id uuid,p_amount_cents integer,p_scope text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RAISE EXCEPTION 'administrator MFA required' USING ERRCODE='42501';END IF;
 UPDATE avofis_guest_private.requests SET state='INVITED',amount_cents=p_amount_cents,scope=btrim(p_scope),approved_by=auth.uid(),approved_at=clock_timestamp() WHERE id=p_id AND state='RECEIVED';
 IF NOT FOUND THEN RAISE EXCEPTION 'not in review' USING ERRCODE='40001';END IF;
 INSERT INTO avofis_guest_private.outbox(request_id,event) VALUES(p_id,'INVITATION');
 INSERT INTO avofis_guest_private.audit(request_id,action,actor) VALUES(p_id,'PREAPPROVED',auth.uid());RETURN p_id;
END $fn$;
CREATE FUNCTION public.avofis_guest_offer(p_token text) RETURNS TABLE(subject text,scope text,amount_cents integer,currency text,form_accepted boolean,payment_available boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' THEN RETURN;END IF;
 RETURN QUERY SELECT r.subject,r.scope,r.amount_cents,r.currency,r.state='FORM_ACCEPTED',false FROM avofis_guest_private.requests r WHERE r.invite_hash=sha256(convert_to(p_token,'UTF8')) AND r.invite_expires>clock_timestamp() AND r.state IN ('INVITED','FORM_ACCEPTED');
END $fn$;
CREATE FUNCTION public.avofis_guest_accept_form(p_token text,p_name text,p_details text,p_accept boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE rid uuid;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' OR p_accept IS DISTINCT FROM true THEN RETURN false;END IF;
 UPDATE avofis_guest_private.requests SET state='FORM_ACCEPTED',form_name=btrim(p_name),form_details=btrim(p_details),form_accepted_at=clock_timestamp()
 WHERE invite_hash=sha256(convert_to(p_token,'UTF8')) AND invite_expires>clock_timestamp() AND state='INVITED' RETURNING id INTO rid;
 IF rid IS NULL THEN RETURN false;END IF;
 INSERT INTO avofis_guest_private.audit(request_id,action) VALUES(rid,'FORM_ACCEPTED');RETURN true;
END $fn$;
-- No PAID writer in this migration. A trusted payment adapter must be separately accepted.
CREATE FUNCTION public.avofis_guest_claim(p_case text,p_code text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE rid uuid; actual_email text;
BEGIN
 IF NOT avofis_intake_private.verified_customer() OR p_case IS NULL OR p_case !~ '^AV-[0-9A-F]{24}$' OR p_code IS NULL OR p_code !~ '^[0-9a-f]{64}$' THEN RETURN false;END IF;
 SELECT lower(u.email) INTO actual_email FROM auth.users u WHERE u.id=auth.uid() AND u.email_confirmed_at IS NOT NULL;
 IF actual_email IS NULL THEN RETURN false;END IF;
 UPDATE avofis_guest_private.requests SET state='CLAIMED',claimed_by=auth.uid(),claim_hash=NULL,claim_expires=NULL WHERE case_number=p_case AND state='PAID' AND email=actual_email AND claim_expires>clock_timestamp() AND claim_hash=sha256(convert_to(p_code,'UTF8')) RETURNING id INTO rid;
 IF rid IS NULL THEN RETURN false;END IF;
 INSERT INTO avofis_guest_private.audit(request_id,action,actor) VALUES(rid,'CLAIMED',auth.uid());RETURN true;
END $fn$;
CREATE FUNCTION public.avofis_guest_my_cases() RETURNS TABLE(case_number text,subject text,state text,created_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF NOT avofis_intake_private.verified_customer() THEN RETURN;END IF;
 RETURN QUERY SELECT r.case_number,r.subject,r.state,r.created_at FROM avofis_guest_private.requests r WHERE r.claimed_by=auth.uid() AND r.state='CLAIMED' ORDER BY r.created_at DESC LIMIT 100;
END $fn$;
REVOKE ALL ON FUNCTION public.avofis_guest_submit(uuid,text,text,text,text),public.avofis_guest_admin_list(integer),public.avofis_guest_preapprove(uuid,integer,text),public.avofis_guest_offer(text),public.avofis_guest_accept_form(text,text,text,boolean),public.avofis_guest_claim(text,text),public.avofis_guest_my_cases() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_guest_submit(uuid,text,text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.avofis_guest_admin_list(integer),public.avofis_guest_preapprove(uuid,integer,text),public.avofis_guest_claim(text,text),public.avofis_guest_my_cases() TO authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_guest_offer(text),public.avofis_guest_accept_form(text,text,text,boolean) TO anon,authenticated;

-- Worker only: durable lease, stable encrypted token across retries, no plaintext token in storage.
CREATE FUNCTION public.avofis_guest_mail_lease(p_lease uuid,p_token_hash text,p_sealed text)
RETURNS TABLE(job_id uuid,event text,recipient text,amount_cents integer,case_number text,sealed_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE job avofis_guest_private.outbox%ROWTYPE; r avofis_guest_private.requests%ROWTYPE;
BEGIN
 IF p_lease IS NULL OR p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' OR p_sealed IS NULL OR length(p_sealed) NOT BETWEEN 50 AND 512 THEN RAISE EXCEPTION 'invalid lease';END IF;
 UPDATE avofis_guest_private.outbox o SET status='FAILED',lease_id=NULL,lease_until=NULL
 WHERE o.status IN ('PENDING','SENDING') AND (o.lease_until IS NULL OR o.lease_until<clock_timestamp()) AND (o.attempts>=5 OR o.created_at<clock_timestamp()-interval '23 hours');
 SELECT * INTO job FROM avofis_guest_private.outbox o WHERE o.status IN ('PENDING','SENDING') AND (o.lease_until IS NULL OR o.lease_until<clock_timestamp()) AND o.attempts<5 AND o.created_at>=clock_timestamp()-interval '23 hours' AND o.event IN ('RECEIPT','INVITATION') ORDER BY o.created_at,o.id LIMIT 1 FOR UPDATE SKIP LOCKED;
 IF NOT FOUND THEN RETURN;END IF;
 SELECT * INTO r FROM avofis_guest_private.requests x WHERE x.id=job.request_id FOR UPDATE;
 IF job.event='INVITATION' AND job.sealed_token IS NULL THEN
  IF r.state<>'INVITED' OR r.invite_hash IS NOT NULL THEN RAISE EXCEPTION 'invalid invitation state';END IF;
  UPDATE avofis_guest_private.requests SET invite_hash=decode(p_token_hash,'hex'),invite_expires=clock_timestamp()+interval '7 days' WHERE id=r.id;
  job.sealed_token:=p_sealed;
 END IF;
 UPDATE avofis_guest_private.outbox o SET status='SENDING',lease_id=p_lease,lease_until=clock_timestamp()+interval '2 minutes',attempts=o.attempts+1,sealed_token=job.sealed_token WHERE o.id=job.id;
 RETURN QUERY SELECT job.id,job.event,r.email,r.amount_cents,r.case_number,job.sealed_token;
END $fn$;
CREATE FUNCTION public.avofis_guest_mail_complete(p_job uuid,p_lease uuid,p_provider_id text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
BEGIN
 IF p_provider_id IS NULL OR length(p_provider_id) NOT BETWEEN 1 AND 180 THEN RETURN false;END IF;
 UPDATE avofis_guest_private.outbox SET status='PROVIDER_ACCEPTED',provider_id=p_provider_id,accepted_at=clock_timestamp(),lease_id=NULL,lease_until=NULL,sealed_token=NULL WHERE id=p_job AND status='SENDING' AND lease_id=p_lease;
 RETURN FOUND;
END $fn$;
REVOKE ALL ON FUNCTION public.avofis_guest_mail_lease(uuid,text,text),public.avofis_guest_mail_complete(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_guest_mail_lease(uuid,text,text),public.avofis_guest_mail_complete(uuid,uuid,text) TO service_role;
