-- Additive commercial workflow; never mark an actual payment in this sandbox candidate.
CREATE TABLE avofis_intake_private.offer_flow(
 intake_id uuid PRIMARY KEY REFERENCES public.avofis_intake(id),
 owner_id uuid NOT NULL REFERENCES auth.users(id),
 phase text NOT NULL CHECK(phase IN ('RECEIVED','REJECTED','OFFERED','FORM_READY','TEST_COMPLETE')),
 user_code text UNIQUE CHECK(user_code ~ '^USR-[0-9A-F]{24}$'),
 offer_version integer NOT NULL DEFAULT 0,
 decision text NOT NULL DEFAULT '',
 amount_cents integer CHECK(amount_cents BETWEEN 1 AND 100000000),
 form_labels jsonb NOT NULL DEFAULT '[]',
 form_answers jsonb,
 test_number text UNIQUE CHECK(test_number ~ '^TEST-[0-9A-F]{24}$'),
 test_receipt text UNIQUE,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((phase IN ('OFFERED','FORM_READY','TEST_COMPLETE'))=(user_code IS NOT NULL AND amount_cents IS NOT NULL)),
 CHECK((phase='TEST_COMPLETE')=(test_number IS NOT NULL AND test_receipt IS NOT NULL))
);
CREATE TABLE avofis_intake_private.offer_messages(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), intake_id uuid NOT NULL REFERENCES avofis_intake_private.offer_flow(intake_id),
 sender text NOT NULL CHECK(sender IN ('CUSTOMER','ADMIN')), actor uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('PRICE','INSTALLMENTS','QUESTION','REPLY')),
 body text NOT NULL CHECK(char_length(btrim(body)) BETWEEN 3 AND 2000),created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE avofis_intake_private.offer_notices(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), intake_id uuid NOT NULL REFERENCES public.avofis_intake(id),
 event text NOT NULL CHECK(event IN ('WELCOME','REJECTED','OFFER','REPLY','TEST_COMPLETE')),
 event_key text NOT NULL, channel text NOT NULL CHECK(channel IN ('email','sms','whatsapp')),
 recipient text NOT NULL, subject text NOT NULL, body text NOT NULL,
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SENDING','PROVIDER_ACCEPTED','FAILED')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 lease uuid, lease_until timestamptz, provider_id text, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(intake_id,event_key)
);
CREATE INDEX offer_notices_queue_idx ON avofis_intake_private.offer_notices(status,created_at);
CREATE TABLE avofis_intake_private.offer_events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), intake_id uuid NOT NULL REFERENCES public.avofis_intake(id),
 actor uuid, event text NOT NULL, at timestamptz NOT NULL DEFAULT clock_timestamp()
);
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['offer_flow','offer_messages','offer_notices','offer_events'] LOOP
 EXECUTE format('ALTER TABLE avofis_intake_private.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE avofis_intake_private.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON avofis_intake_private.%I FROM PUBLIC,anon,authenticated',t);
END LOOP; END $$;
CREATE FUNCTION avofis_intake_private.offer_notice(p_id uuid,p_event text,p_key text,p_subject text,p_body text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE u record; ch text; dest text;
BEGIN
 SELECT a.email,a.email_confirmed_at,a.phone,a.phone_confirmed_at INTO u FROM public.avofis_intake i JOIN auth.users a ON a.id=i.owner_id WHERE i.id=p_id;
 IF u.email_confirmed_at IS NOT NULL AND nullif(u.email,'') IS NOT NULL THEN ch:='email';dest:=u.email;
 ELSIF u.phone_confirmed_at IS NOT NULL AND nullif(u.phone,'') IS NOT NULL THEN ch:='sms';dest:=u.phone;
 ELSE RETURN; END IF;
 INSERT INTO avofis_intake_private.offer_notices(intake_id,event,event_key,channel,recipient,subject,body) VALUES(p_id,p_event,p_key,ch,dest,p_subject,p_body) ON CONFLICT(intake_id,event_key) DO NOTHING;
END $$;
CREATE FUNCTION avofis_intake_private.offer_welcome() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 INSERT INTO avofis_intake_private.offer_flow(intake_id,owner_id,phase) VALUES(NEW.id,NEW.owner_id,'RECEIVED');
 PERFORM avofis_intake_private.offer_notice(NEW.id,'WELCOME','welcome','AVOfis — Hoş geldiniz','Başvurunuz için teşekkür ederiz. Talebinizi inceleyeceğiz. Uygun bulunursa kullanıcı kodunuz, kişiye özel formunuz ve ücret teklifiniz bildirilecektir. Ödeme öncesinde soru, karşı teklif veya taksit talebi iletebilirsiniz. Dosya numarası yalnız doğrulanmış ödeme sonrasında oluşturulur. Sonuçları doğrulanmış hesabınızdan izleyin: https://avofis.com/dosyalarim . Bu mesaj sözleşme veya ödeme onayı değildir.');
 RETURN NEW;
END $$;
CREATE TRIGGER avofis_offer_welcome AFTER INSERT ON public.avofis_intake FOR EACH ROW EXECUTE FUNCTION avofis_intake_private.offer_welcome();
-- Preserve historical files and applications; do not send retrospective welcomes.
INSERT INTO avofis_intake_private.offer_flow(intake_id,owner_id,phase)
 SELECT i.id,i.owner_id,'RECEIVED' FROM public.avofis_intake i WHERE NOT EXISTS(SELECT 1 FROM avofis_intake_private.approved_files f WHERE f.intake_id=i.id);
-- No new payment-free file issuance through the older administrator endpoint.
REVOKE EXECUTE ON FUNCTION public.avofis_issue_approved_file(uuid,integer,boolean) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION avofis_intake_private.password_session() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT avofis_intake_private.verified_customer() AND EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(auth.jwt()->'amr')='array' THEN auth.jwt()->'amr' ELSE '[]'::jsonb END) j WHERE j->>'method'='password')
$$;
CREATE FUNCTION public.avofis_offer_decide(p_id uuid,p_revision integer,p_accept boolean,p_reason text,p_amount integer,p_fields jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.avofis_intake%ROWTYPE; f avofis_intake_private.offer_flow%ROWTYPE; n integer; code text; label jsonb;
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501';END IF;
 SELECT * INTO r FROM public.avofis_intake WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.revision<>p_revision THEN RAISE EXCEPTION 'stale revision' USING ERRCODE='40001';END IF;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE intake_id=p_id FOR UPDATE;
 IF NOT FOUND OR f.phase NOT IN ('RECEIVED','OFFERED','FORM_READY') OR p_accept IS NULL OR coalesce(char_length(btrim(p_reason)),0) NOT BETWEEN 3 AND 2000 THEN RAISE EXCEPTION 'invalid decision';END IF;
 n:=f.offer_version+1;
 IF NOT p_accept THEN
  UPDATE avofis_intake_private.offer_flow SET phase='REJECTED',decision=btrim(p_reason),user_code=NULL,amount_cents=NULL,form_labels='[]',form_answers=NULL,offer_version=n,updated_at=clock_timestamp() WHERE intake_id=p_id;
  PERFORM avofis_intake_private.offer_notice(p_id,'REJECTED','decision-'||n,'AVOfis — Başvurunuz hakkında','Başvurunuzu değerlendirdik. Şu anda talebinizi kabul edemiyoruz. Gerekçemiz: '||btrim(p_reason)||'. Bize duyduğunuz güven ve ilginiz için teşekkür eder, iyi günler dileriz.');
 ELSE
  IF p_amount IS NULL OR p_amount NOT BETWEEN 1 AND 100000000 OR jsonb_typeof(p_fields) IS DISTINCT FROM 'array' OR jsonb_array_length(p_fields) NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'invalid offer';END IF;
  FOR label IN SELECT value FROM jsonb_array_elements(p_fields) LOOP
   IF jsonb_typeof(label)<>'string' OR length(btrim(label#>>'{}')) NOT BETWEEN 2 AND 180 THEN RAISE EXCEPTION 'invalid form field';END IF;
  END LOOP;
  IF (SELECT count(DISTINCT value) FROM jsonb_array_elements(p_fields))<>jsonb_array_length(p_fields) THEN RAISE EXCEPTION 'duplicate form labels';END IF;
  code:=coalesce(f.user_code,'USR-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24)));
  UPDATE avofis_intake_private.offer_flow SET phase='OFFERED',decision=btrim(p_reason),user_code=code,amount_cents=p_amount,form_labels=p_fields,form_answers=NULL,offer_version=n,updated_at=clock_timestamp() WHERE intake_id=p_id;
  PERFORM avofis_intake_private.offer_notice(p_id,'OFFER','decision-'||n,'AVOfis — Olumlu ön değerlendirme','Talebiniz ön değerlendirmede uygun bulundu. Kullanıcı kodunuz: '||code||'. Teklif tutarı: '||to_char(p_amount::numeric/100,'FM9999999990.00')||' EUR. Kişiye özel formunuzu ve ödeme bilgilerini https://avofis.com/dosyalarim adresinde doğrulanmış hesabınız ve parolanızla açın. Ödeme öncesi soru, karşı teklif veya taksit talebi iletebilirsiniz. Gerçek ödeme şu anda kapalıdır.');
 END IF;
 INSERT INTO avofis_intake_private.offer_events(intake_id,actor,event) VALUES(p_id,auth.uid(),CASE WHEN p_accept THEN 'OFFERED' ELSE 'REJECTED' END);
 RETURN jsonb_build_object('phase',CASE WHEN p_accept THEN 'OFFERED' ELSE 'REJECTED' END,'user_code',code,'version',n);
END $$;
CREATE FUNCTION public.avofis_my_offer_status() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT f.intake_id,i.subject,f.phase,CASE WHEN f.phase='REJECTED' THEN f.decision ELSE '' END AS rejection_reason FROM avofis_intake_private.offer_flow f JOIN public.avofis_intake i ON i.id=f.intake_id WHERE f.owner_id=auth.uid() AND avofis_intake_private.verified_customer() ORDER BY f.updated_at DESC LIMIT 100)x
$$;
CREATE FUNCTION public.avofis_offer_open(p_code text,p_number text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE f avofis_intake_private.offer_flow%ROWTYPE;
BEGIN
 IF NOT avofis_intake_private.password_session() THEN RETURN NULL;END IF;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE owner_id=auth.uid() AND user_code=p_code AND phase IN ('OFFERED','FORM_READY','TEST_COMPLETE');
 IF NOT FOUND OR (f.phase='TEST_COMPLETE' AND p_number IS DISTINCT FROM f.test_number) THEN RETURN NULL;END IF;
 RETURN jsonb_build_object('id',f.intake_id,'phase',f.phase,'version',f.offer_version,'decision',f.decision,'amount_cents',f.amount_cents,'fields',f.form_labels,'answers',f.form_answers,'test_number',f.test_number,'messages',(SELECT coalesce(jsonb_agg(x ORDER BY x.created_at),'[]'::jsonb) FROM (SELECT sender,kind,body,created_at FROM avofis_intake_private.offer_messages WHERE intake_id=f.intake_id ORDER BY created_at DESC LIMIT 100)x));
END $$;
CREATE FUNCTION public.avofis_offer_form(p_code text,p_version integer,p_answers jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE f avofis_intake_private.offer_flow%ROWTYPE; answer jsonb;
BEGIN
 IF NOT avofis_intake_private.password_session() THEN RETURN false;END IF;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE user_code=p_code AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND OR f.phase NOT IN ('OFFERED','FORM_READY') OR f.offer_version<>p_version OR jsonb_typeof(p_answers) IS DISTINCT FROM 'array' OR jsonb_array_length(p_answers)<>jsonb_array_length(f.form_labels) THEN RETURN false;END IF;
 FOR answer IN SELECT value FROM jsonb_array_elements(p_answers) LOOP IF jsonb_typeof(answer)<>'string' OR length(btrim(answer#>>'{}')) NOT BETWEEN 1 AND 2000 THEN RETURN false;END IF;END LOOP;
 UPDATE avofis_intake_private.offer_flow SET phase='FORM_READY',form_answers=p_answers,updated_at=clock_timestamp() WHERE intake_id=f.intake_id;
 INSERT INTO avofis_intake_private.offer_events(intake_id,actor,event) VALUES(f.intake_id,auth.uid(),'FORM_READY');
 RETURN true;
END $$;
CREATE FUNCTION public.avofis_offer_message(p_code text,p_kind text,p_body text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE f avofis_intake_private.offer_flow%ROWTYPE;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_kind NOT IN ('PRICE','INSTALLMENTS','QUESTION') OR coalesce(length(btrim(p_body)),0) NOT BETWEEN 3 AND 2000 THEN RETURN false;END IF;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE owner_id=auth.uid() AND user_code=p_code AND phase IN ('OFFERED','FORM_READY') FOR UPDATE;
 IF NOT FOUND OR (SELECT count(*) FROM avofis_intake_private.offer_messages WHERE intake_id=f.intake_id AND sender='CUSTOMER' AND created_at>clock_timestamp()-interval '24 hours')>=20 THEN RETURN false;END IF;
 INSERT INTO avofis_intake_private.offer_messages(intake_id,sender,actor,kind,body) VALUES(f.intake_id,'CUSTOMER',auth.uid(),p_kind,btrim(p_body));
 RETURN true;
END $$;
CREATE FUNCTION public.avofis_offer_admin_read(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE f avofis_intake_private.offer_flow%ROWTYPE;
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501';END IF;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE intake_id=p_id;IF NOT FOUND THEN RETURN NULL;END IF;
 RETURN to_jsonb(f)||jsonb_build_object('messages',(SELECT coalesce(jsonb_agg(x ORDER BY x.created_at),'[]'::jsonb) FROM (SELECT sender,kind,body,created_at FROM avofis_intake_private.offer_messages WHERE intake_id=p_id ORDER BY created_at DESC LIMIT 100)x),'notices',(SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT event,channel,status,created_at FROM avofis_intake_private.offer_notices WHERE intake_id=p_id ORDER BY created_at DESC LIMIT 50)x));
END $$;
CREATE FUNCTION public.avofis_offer_admin_reply(p_id uuid,p_body text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE mid uuid;
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501';END IF;
 IF coalesce(length(btrim(p_body)),0) NOT BETWEEN 3 AND 2000 OR NOT EXISTS(SELECT 1 FROM avofis_intake_private.offer_flow WHERE intake_id=p_id AND phase IN ('OFFERED','FORM_READY')) THEN RETURN false;END IF;
 INSERT INTO avofis_intake_private.offer_messages(intake_id,sender,actor,kind,body) VALUES(p_id,'ADMIN',auth.uid(),'REPLY',btrim(p_body)) RETURNING id INTO mid;
 PERFORM avofis_intake_private.offer_notice(p_id,'REPLY','reply-'||mid,'AVOfis — Mesajınıza yanıt','Mesajınıza yanıt verildi. Kişisel hesabınıza giriş yaparak inceleyebilirsiniz: https://avofis.com/dosyalarim');
 RETURN true;
END $$;
-- Payment provider must be reconciled in a separate sandbox. This function is not granted to API roles
-- and must not be deployed to production as a payment verifier.
CREATE FUNCTION avofis_intake_private.complete_test_payment(p_id uuid,p_version integer,p_amount integer,p_reference text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE f avofis_intake_private.offer_flow%ROWTYPE; n text;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^fixture_[A-Za-z0-9_-]{12,100}$' THEN RAISE EXCEPTION 'synthetic receipt only';END IF;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE intake_id=p_id FOR UPDATE;
 IF NOT FOUND OR f.offer_version<>p_version OR f.amount_cents<>p_amount THEN RAISE EXCEPTION 'payment mismatch';END IF;
 IF f.phase='TEST_COMPLETE' AND f.test_receipt=p_reference THEN RETURN f.test_number;END IF;
 IF f.phase<>'FORM_READY' THEN RAISE EXCEPTION 'not ready';END IF;
 n:='TEST-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24));
 UPDATE avofis_intake_private.offer_flow SET phase='TEST_COMPLETE',test_number=n,test_receipt=p_reference,updated_at=clock_timestamp() WHERE intake_id=p_id;
 INSERT INTO avofis_intake_private.offer_events(intake_id,event) VALUES(p_id,'TEST_COMPLETE');RETURN n;
END $$;
CREATE FUNCTION public.avofis_offer_notice_lease(p_lease uuid) RETURNS TABLE(job_id uuid,channel text,recipient text,subject text,body text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_lease IS NULL THEN RAISE EXCEPTION 'invalid lease';END IF;
 UPDATE avofis_intake_private.offer_notices SET status='FAILED',lease=NULL,lease_until=NULL WHERE status IN ('PENDING','SENDING') AND attempts>=5 AND (lease_until IS NULL OR lease_until<clock_timestamp());
 RETURN QUERY WITH picked AS (SELECT n.id FROM avofis_intake_private.offer_notices n WHERE n.status IN ('PENDING','SENDING') AND n.attempts<5 AND (n.lease_until IS NULL OR n.lease_until<clock_timestamp()) ORDER BY n.created_at FOR UPDATE SKIP LOCKED LIMIT 1)
 UPDATE avofis_intake_private.offer_notices n SET status='SENDING',attempts=n.attempts+1,lease=p_lease,lease_until=clock_timestamp()+interval '2 minutes' FROM picked WHERE n.id=picked.id RETURNING n.id,n.channel,n.recipient,n.subject,n.body;
END $$;
CREATE FUNCTION public.avofis_offer_notice_complete(p_id uuid,p_lease uuid,p_provider text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_provider IS NULL OR length(p_provider) NOT BETWEEN 1 AND 180 THEN RETURN false;END IF;
 UPDATE avofis_intake_private.offer_notices SET status='PROVIDER_ACCEPTED',provider_id=p_provider,lease=NULL,lease_until=NULL WHERE id=p_id AND lease=p_lease AND status='SENDING';RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION avofis_intake_private.offer_notice(uuid,text,text,text,text),avofis_intake_private.offer_welcome(),avofis_intake_private.password_session(),avofis_intake_private.complete_test_payment(uuid,integer,integer,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.avofis_offer_decide(uuid,integer,boolean,text,integer,jsonb),public.avofis_my_offer_status(),public.avofis_offer_open(text,text),public.avofis_offer_form(text,integer,jsonb),public.avofis_offer_message(text,text,text),public.avofis_offer_admin_read(uuid),public.avofis_offer_admin_reply(uuid,text),public.avofis_offer_notice_lease(uuid),public.avofis_offer_notice_complete(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_offer_decide(uuid,integer,boolean,text,integer,jsonb),public.avofis_my_offer_status(),public.avofis_offer_open(text,text),public.avofis_offer_form(text,integer,jsonb),public.avofis_offer_message(text,text,text),public.avofis_offer_admin_read(uuid),public.avofis_offer_admin_reply(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_offer_notice_lease(uuid),public.avofis_offer_notice_complete(uuid,uuid,text) TO service_role;
