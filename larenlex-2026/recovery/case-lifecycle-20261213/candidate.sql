-- CANDIDATE ONLY. No payment provider enabled. Apply/test in isolated database first.
BEGIN;
CREATE TABLE avofis_intake_private.case_consents(
 intake_id uuid PRIMARY KEY REFERENCES public.avofis_intake(id),
 owner_id uuid NOT NULL REFERENCES auth.users(id), version integer NOT NULL,
 amount_cents integer NOT NULL CHECK(amount_cents>0), snapshot_hash bytea NOT NULL,
 accepted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE avofis_intake_private.case_payment_evidence(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), intake_id uuid NOT NULL REFERENCES public.avofis_intake(id),
 offer_version integer NOT NULL, snapshot_hash bytea NOT NULL, amount_cents integer NOT NULL CHECK(amount_cents>0),
 currency text NOT NULL CHECK(currency='EUR'), mode text NOT NULL CHECK(mode IN ('TEST','LIVE')),
 provider text NOT NULL CHECK(provider='stripe'), provider_account text NOT NULL CHECK(length(btrim(provider_account))>0),
 provider_event text NOT NULL, provider_payment text NOT NULL, verified_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(provider,provider_account,mode,provider_event), UNIQUE(provider,provider_account,mode,provider_payment)
);
CREATE TABLE avofis_intake_private.case_register(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), intake_id uuid NOT NULL UNIQUE REFERENCES public.avofis_intake(id),
 owner_id uuid NOT NULL REFERENCES auth.users(id), payment_id uuid NOT NULL UNIQUE REFERENCES avofis_intake_private.case_payment_evidence(id),
 case_number text NOT NULL UNIQUE, mode text NOT NULL CHECK(mode IN ('TEST','LIVE')),
 status text NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','PROCESSING','NEEDS_INFO','ANSWERED','CLOSED')),
 opened_at timestamptz NOT NULL DEFAULT clock_timestamp(), closed_at timestamptz,
 CHECK((mode='TEST' AND case_number ~ '^TEST-[0-9A-F]{24}$') OR (mode='LIVE' AND case_number ~ '^AV-[0-9A-F]{24}$'))
);
CREATE TABLE avofis_intake_private.case_timeline(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES avofis_intake_private.case_register(id),
 actor uuid, event text NOT NULL CHECK(event IN ('OPENED','REQUEST','ACTION','DOCUMENT_TEXT','MESSAGE','STATUS','PUBLISHED_DOCUMENT')),
 summary text NOT NULL CHECK(length(btrim(summary)) BETWEEN 1 AND 1000), occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE avofis_intake_private.case_submissions(
 id uuid PRIMARY KEY, case_id uuid NOT NULL REFERENCES avofis_intake_private.case_register(id), actor uuid NOT NULL,
 sender text NOT NULL CHECK(sender IN ('CUSTOMER','ADMIN')),
 kind text NOT NULL CHECK(kind IN ('REQUEST','ACTION','DOCUMENT_TEXT','MESSAGE','PUBLISHED_DOCUMENT')),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 3 AND 180),
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 3 AND 20000), created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX case_register_owner_idx ON avofis_intake_private.case_register(owner_id,opened_at DESC);
CREATE INDEX case_timeline_case_idx ON avofis_intake_private.case_timeline(case_id,occurred_at,id);
CREATE INDEX case_submissions_case_idx ON avofis_intake_private.case_submissions(case_id,created_at,id);
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['case_consents','case_payment_evidence','case_register','case_timeline','case_submissions'] LOOP
 EXECUTE format('ALTER TABLE avofis_intake_private.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE avofis_intake_private.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON avofis_intake_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
END LOOP; END $$;

CREATE FUNCTION avofis_intake_private.case_offer_hash(f avofis_intake_private.offer_flow) RETURNS bytea
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT sha256(convert_to(jsonb_build_array(f.offer_version,f.amount_cents,f.decision,f.form_labels,f.form_answers)::text,'UTF8'))
$$;
CREATE FUNCTION public.avofis_case_accept(p_id uuid,p_version integer,p_amount integer,p_accept boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE f avofis_intake_private.offer_flow%ROWTYPE;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_accept IS DISTINCT FROM true THEN RETURN false;END IF;
 PERFORM 1 FROM public.avofis_intake WHERE id=p_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RETURN false;END IF;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE intake_id=p_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND OR f.phase<>'FORM_READY' OR f.offer_version IS DISTINCT FROM p_version OR f.amount_cents IS DISTINCT FROM p_amount OR f.form_answers IS NULL OR EXISTS(SELECT 1 FROM avofis_intake_private.case_register WHERE intake_id=p_id) THEN RETURN false;END IF;
 INSERT INTO avofis_intake_private.case_consents(intake_id,owner_id,version,amount_cents,snapshot_hash)
 VALUES(f.intake_id,f.owner_id,f.offer_version,f.amount_cents,avofis_intake_private.case_offer_hash(f))
 ON CONFLICT(intake_id) DO UPDATE SET version=EXCLUDED.version,amount_cents=EXCLUDED.amount_cents,snapshot_hash=EXCLUDED.snapshot_hash,accepted_at=clock_timestamp()
 WHERE case_consents.snapshot_hash IS DISTINCT FROM EXCLUDED.snapshot_hash;
 RETURN true;
END $$;

-- Trust boundary: no RPC or service_role grant for evidence insertion/finalization.
-- A future separately reviewed provider adapter must create evidence only after signed event,
-- independent retrieval of paid status, account, mode, amount, order and accepted snapshot checks.
-- Never use a browser callback, an administrator assertion or a test event to create LIVE evidence.
CREATE FUNCTION avofis_intake_private.case_finalize(p_payment uuid) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE e avofis_intake_private.case_payment_evidence%ROWTYPE; f avofis_intake_private.offer_flow%ROWTYPE; a avofis_intake_private.case_consents%ROWTYPE; c avofis_intake_private.case_register%ROWTYPE;
BEGIN
 SELECT * INTO e FROM avofis_intake_private.case_payment_evidence WHERE id=p_payment;
 IF NOT FOUND THEN RAISE EXCEPTION 'missing verified payment';END IF;
 PERFORM 1 FROM public.avofis_intake WHERE id=e.intake_id FOR UPDATE;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE intake_id=e.intake_id FOR UPDATE;
 SELECT * INTO c FROM avofis_intake_private.case_register WHERE intake_id=e.intake_id;
 IF FOUND THEN
  IF c.payment_id=e.id THEN RETURN c.case_number;END IF;
  RAISE EXCEPTION 'case already has another payment';
 END IF;
 SELECT * INTO a FROM avofis_intake_private.case_consents WHERE intake_id=e.intake_id;
 IF NOT FOUND OR f.phase IS DISTINCT FROM 'FORM_READY' OR a.owner_id IS DISTINCT FROM f.owner_id OR a.version IS DISTINCT FROM f.offer_version OR e.offer_version IS DISTINCT FROM f.offer_version OR a.amount_cents IS DISTINCT FROM f.amount_cents OR e.amount_cents IS DISTINCT FROM f.amount_cents OR a.snapshot_hash IS DISTINCT FROM avofis_intake_private.case_offer_hash(f) OR e.snapshot_hash IS DISTINCT FROM a.snapshot_hash THEN RAISE EXCEPTION 'unaccepted or mismatched offer';END IF;
 -- LIVE issuance intentionally locked until a verified provider adapter and separate release.
 IF e.mode<>'TEST' THEN RAISE EXCEPTION 'live settlement disabled';END IF;
 INSERT INTO avofis_intake_private.case_register(intake_id,owner_id,payment_id,case_number,mode)
 VALUES(f.intake_id,f.owner_id,e.id,'TEST-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24)),e.mode) RETURNING * INTO c;
 INSERT INTO avofis_intake_private.case_timeline(case_id,event,summary) VALUES(c.id,'OPENED','Test ödeme doğrulaması — gerçek dosya veya tahsilat değildir.');
 RETURN c.case_number;
END $$;

CREATE FUNCTION avofis_intake_private.case_freeze_paid_offer() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM avofis_intake_private.case_register WHERE intake_id=OLD.intake_id) AND (NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.phase IS DISTINCT FROM OLD.phase OR avofis_intake_private.case_offer_hash(NEW) IS DISTINCT FROM avofis_intake_private.case_offer_hash(OLD)) THEN RAISE EXCEPTION 'registered case offer is immutable';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER case_freeze_paid_offer BEFORE UPDATE ON avofis_intake_private.offer_flow FOR EACH ROW EXECUTE FUNCTION avofis_intake_private.case_freeze_paid_offer();

CREATE FUNCTION public.avofis_case_list() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM
 (SELECT c.id,c.case_number,c.intake_id,i.subject,c.mode,c.status,c.opened_at,c.closed_at
 FROM avofis_intake_private.case_register c JOIN public.avofis_intake i ON i.id=c.intake_id
 WHERE avofis_intake_private.password_session() AND c.owner_id=auth.uid() ORDER BY c.opened_at DESC LIMIT 100)x
$$;
CREATE FUNCTION public.avofis_case_detail(p_case uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c avofis_intake_private.case_register%ROWTYPE; result jsonb;
BEGIN
 IF NOT avofis_intake_private.password_session() THEN RETURN NULL;END IF;
 SELECT * INTO c FROM avofis_intake_private.case_register WHERE id=p_case AND (owner_id=auth.uid() OR avofis_intake_private.is_admin());
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT jsonb_build_object('id',c.id,'intake_id',c.intake_id,'number',c.case_number,'mode',c.mode,'status',c.status,'opened_at',c.opened_at,'closed_at',c.closed_at,'subject',i.subject,'amount_cents',e.amount_cents,'currency',e.currency,'payment_reference',e.provider_payment,'paid_at',e.verified_at,
 'timeline',(SELECT coalesce(jsonb_agg(x ORDER BY x.occurred_at,x.id),'[]'::jsonb) FROM (SELECT id,event,summary,occurred_at FROM avofis_intake_private.case_timeline WHERE case_id=c.id ORDER BY occurred_at DESC,id DESC LIMIT 200)x),
 'submissions',(SELECT coalesce(jsonb_agg(x ORDER BY x.created_at,x.id),'[]'::jsonb) FROM (SELECT id,sender,kind,title,body,created_at FROM avofis_intake_private.case_submissions WHERE case_id=c.id ORDER BY created_at DESC,id DESC LIMIT 100)x))
 INTO result FROM public.avofis_intake i JOIN avofis_intake_private.case_payment_evidence e ON e.id=c.payment_id WHERE i.id=c.intake_id;
 RETURN result;
END $$;
CREATE FUNCTION public.avofis_case_submit(p_case uuid,p_id uuid,p_kind text,p_title text,p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c avofis_intake_private.case_register%ROWTYPE; old avofis_intake_private.case_submissions%ROWTYPE; sender_role text;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_id IS NULL OR coalesce(length(btrim(p_title)),0) NOT BETWEEN 3 AND 180 OR coalesce(length(btrim(p_body)),0) NOT BETWEEN 3 AND 20000 THEN RETURN NULL;END IF;
 SELECT * INTO c FROM avofis_intake_private.case_register WHERE id=p_case AND (owner_id=auth.uid() OR avofis_intake_private.is_admin()) FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL;END IF;
 sender_role:=CASE WHEN c.owner_id=auth.uid() THEN 'CUSTOMER' ELSE 'ADMIN' END;
 IF (sender_role='CUSTOMER' AND (p_kind IS NULL OR p_kind NOT IN ('REQUEST','ACTION','DOCUMENT_TEXT','MESSAGE'))) OR (sender_role='ADMIN' AND (p_kind IS NULL OR p_kind NOT IN ('MESSAGE','PUBLISHED_DOCUMENT'))) THEN RETURN NULL;END IF;
 SELECT * INTO old FROM avofis_intake_private.case_submissions WHERE id=p_id;
 IF FOUND THEN
  IF old.case_id=c.id AND old.actor=auth.uid() AND old.sender=sender_role AND old.kind=p_kind AND old.title=btrim(p_title) AND old.body=btrim(p_body) THEN RETURN old.id;END IF;
  RETURN NULL;
 END IF;
 IF c.status='CLOSED' OR (SELECT count(*) FROM avofis_intake_private.case_submissions WHERE case_id=c.id AND actor=auth.uid() AND created_at>clock_timestamp()-interval '24 hours')>=30 THEN RETURN NULL;END IF;
 INSERT INTO avofis_intake_private.case_submissions(id,case_id,actor,sender,kind,title,body) VALUES(p_id,c.id,auth.uid(),sender_role,p_kind,btrim(p_title),btrim(p_body));
 INSERT INTO avofis_intake_private.case_timeline(case_id,actor,event,summary) VALUES(c.id,auth.uid(),p_kind,btrim(p_title));
 RETURN p_id;
END $$;
CREATE FUNCTION public.avofis_case_set_status(p_case uuid,p_expected text,p_next text,p_summary text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c avofis_intake_private.case_register%ROWTYPE;
BEGIN
 IF NOT avofis_intake_private.is_admin() OR coalesce(length(btrim(p_summary)),0) NOT BETWEEN 3 AND 1000 THEN RETURN false;END IF;
 SELECT * INTO c FROM avofis_intake_private.case_register WHERE id=p_case FOR UPDATE;
 IF NOT FOUND OR c.status IS DISTINCT FROM p_expected OR NOT coalesce((c.status='OPEN' AND p_next IN ('PROCESSING','NEEDS_INFO')) OR (c.status='PROCESSING' AND p_next IN ('NEEDS_INFO','ANSWERED')) OR (c.status='NEEDS_INFO' AND p_next='PROCESSING') OR (c.status='ANSWERED' AND p_next IN ('PROCESSING','CLOSED')),false) THEN RETURN false;END IF;
 UPDATE avofis_intake_private.case_register SET status=p_next,closed_at=CASE WHEN p_next='CLOSED' THEN clock_timestamp() ELSE NULL END WHERE id=c.id;
 INSERT INTO avofis_intake_private.case_timeline(case_id,actor,event,summary) VALUES(c.id,auth.uid(),'STATUS',p_next||' — '||left(btrim(p_summary),970));
 RETURN true;
END $$;

REVOKE ALL ON FUNCTION avofis_intake_private.case_offer_hash(avofis_intake_private.offer_flow),avofis_intake_private.case_finalize(uuid),avofis_intake_private.case_freeze_paid_offer() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.avofis_case_accept(uuid,integer,integer,boolean),public.avofis_case_list(),public.avofis_case_detail(uuid),public.avofis_case_submit(uuid,uuid,text,text,text),public.avofis_case_set_status(uuid,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.avofis_case_accept(uuid,integer,integer,boolean),public.avofis_case_list(),public.avofis_case_detail(uuid),public.avofis_case_submit(uuid,uuid,text,text,text),public.avofis_case_set_status(uuid,text,text,text) TO authenticated;
COMMIT;
