-- Isolated candidate: separate AVOfis marketplace. No live payment or production role changes.
BEGIN;
CREATE SCHEMA avofis_market_private;
REVOKE ALL ON SCHEMA avofis_market_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE avofis_market_private.professional(
 user_id uuid PRIMARY KEY REFERENCES auth.users(id),jurisdiction text NOT NULL CHECK(length(btrim(jurisdiction)) BETWEEN 2 AND 80),
 scope text NOT NULL CHECK(length(btrim(scope)) BETWEEN 3 AND 1000),approved_by uuid NOT NULL REFERENCES auth.users(id),
 approved_at timestamptz NOT NULL DEFAULT clock_timestamp(),active boolean NOT NULL DEFAULT true
);
CREATE TABLE avofis_market_private.job(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employer uuid NOT NULL REFERENCES auth.users(id),
 category text NOT NULL CHECK(category IN ('LEGAL_RESEARCH','DOCUMENT_REVIEW','DRAFTING','TRANSLATION','COMPLIANCE','OTHER_LEGAL')),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 3 AND 150), summary text NOT NULL CHECK(length(btrim(summary)) BETWEEN 10 AND 2000),
 budget_cents integer NOT NULL CHECK(budget_cents BETWEEN 1 AND 100000000), duration_days integer NOT NULL CHECK(duration_days BETWEEN 1 AND 365),
 jurisdiction text NOT NULL CHECK(length(btrim(jurisdiction)) BETWEEN 2 AND 80),
 status text NOT NULL DEFAULT 'PENDING_MODERATION' CHECK(status IN ('PENDING_MODERATION','PUBLISHED','REJECTED','CONTRACTED')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),published_at timestamptz,moderated_by uuid REFERENCES auth.users(id)
);
CREATE TABLE avofis_market_private.proposal(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),job_id uuid NOT NULL REFERENCES avofis_market_private.job(id),
 professional uuid NOT NULL REFERENCES avofis_market_private.professional(user_id),version integer NOT NULL CHECK(version>0),
 proposer uuid NOT NULL REFERENCES auth.users(id),scope text NOT NULL CHECK(length(btrim(scope)) BETWEEN 10 AND 4000),
 amount_cents integer NOT NULL CHECK(amount_cents BETWEEN 1 AND 100000000),duration_days integer NOT NULL CHECK(duration_days BETWEEN 1 AND 365),
 rules_version text NOT NULL CHECK(rules_version='DRAFT-2026-12-13'),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(job_id,professional,version)
);
CREATE TABLE avofis_market_private.contract(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),job_id uuid NOT NULL UNIQUE REFERENCES avofis_market_private.job(id),
 proposal_id uuid NOT NULL UNIQUE REFERENCES avofis_market_private.proposal(id),employer uuid NOT NULL REFERENCES auth.users(id),professional uuid NOT NULL REFERENCES auth.users(id),
 scope text NOT NULL,amount_cents integer NOT NULL CHECK(amount_cents>0),currency text NOT NULL DEFAULT 'EUR' CHECK(currency='EUR'),
 rules_version text NOT NULL,proposed_at timestamptz NOT NULL,accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 due_at timestamptz NOT NULL,accepted_by uuid NOT NULL REFERENCES auth.users(id),terms_hash bytea NOT NULL,
 status text NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','SUBMITTED','REVISION_REQUESTED','PAYMENT_PENDING','TEST_RELEASED')),
 CHECK(employer<>professional)
);
CREATE TABLE avofis_market_private.delivery(
 id uuid PRIMARY KEY,contract_id uuid NOT NULL REFERENCES avofis_market_private.contract(id),version integer NOT NULL CHECK(version>0),
 summary text NOT NULL CHECK(length(btrim(summary)) BETWEEN 5 AND 1000),body text NOT NULL CHECK(length(btrim(body)) BETWEEN 10 AND 60000),
 content_hash bytea NOT NULL,submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),late boolean NOT NULL,
 UNIQUE(contract_id,version)
);
CREATE TABLE avofis_market_private.event(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),job_id uuid NOT NULL REFERENCES avofis_market_private.job(id),
 contract_id uuid REFERENCES avofis_market_private.contract(id),actor uuid,event text NOT NULL,
 summary text NOT NULL CHECK(length(btrim(summary)) BETWEEN 1 AND 1000),created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE avofis_market_private.test_payment(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),contract_id uuid NOT NULL UNIQUE REFERENCES avofis_market_private.contract(id),
 delivery_id uuid NOT NULL REFERENCES avofis_market_private.delivery(id),amount_cents integer NOT NULL CHECK(amount_cents>0),
 currency text NOT NULL CHECK(currency='EUR'),provider_event text NOT NULL UNIQUE,provider_payment text NOT NULL UNIQUE,
 mode text NOT NULL CHECK(mode='TEST'),verified_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX market_job_public_idx ON avofis_market_private.job(status,published_at DESC);
CREATE INDEX market_proposal_party_idx ON avofis_market_private.proposal(job_id,professional,version DESC);
CREATE INDEX market_event_contract_idx ON avofis_market_private.event(contract_id,created_at,id);
DO $$ DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['professional','job','proposal','contract','delivery','event','test_payment'] LOOP
 EXECUTE format('ALTER TABLE avofis_market_private.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE avofis_market_private.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON avofis_market_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
END LOOP;END $$;
CREATE FUNCTION public.avofis_market_approve_professional(p_user uuid,p_jurisdiction text,p_scope text,p_active boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT avofis_intake_private.is_admin() OR p_active IS NULL OR p_user IS NULL OR p_user=auth.uid() OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_user AND (email_confirmed_at IS NOT NULL OR phone_confirmed_at IS NOT NULL)) THEN RETURN false;END IF;
 INSERT INTO avofis_market_private.professional(user_id,jurisdiction,scope,approved_by,active) VALUES(p_user,btrim(p_jurisdiction),btrim(p_scope),auth.uid(),p_active)
 ON CONFLICT(user_id) DO UPDATE SET jurisdiction=EXCLUDED.jurisdiction,scope=EXCLUDED.scope,active=EXCLUDED.active,approved_by=auth.uid(),approved_at=clock_timestamp();
 RETURN true;
END $$;
CREATE FUNCTION public.avofis_market_create_job(p_id uuid,p_category text,p_title text,p_summary text,p_budget integer,p_days integer,p_jurisdiction text,p_consent boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j avofis_market_private.job%ROWTYPE;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_consent IS DISTINCT FROM true OR p_id IS NULL THEN RETURN NULL;END IF;
 IF (SELECT count(*) FROM avofis_market_private.job WHERE employer=auth.uid() AND created_at>clock_timestamp()-interval '24 hours')>=10 THEN RETURN NULL;END IF;
 SELECT * INTO j FROM avofis_market_private.job WHERE id=p_id;
 IF FOUND THEN
  IF j.employer=auth.uid() AND j.category=p_category AND j.title=btrim(p_title) AND j.summary=btrim(p_summary) AND j.budget_cents=p_budget AND j.duration_days=p_days AND j.jurisdiction=btrim(p_jurisdiction) THEN RETURN j.id;END IF;
  RETURN NULL;
 END IF;
 INSERT INTO avofis_market_private.job(id,employer,category,title,summary,budget_cents,duration_days,jurisdiction) VALUES(p_id,auth.uid(),p_category,btrim(p_title),btrim(p_summary),p_budget,p_days,btrim(p_jurisdiction));
 INSERT INTO avofis_market_private.event(job_id,actor,event,summary) VALUES(p_id,auth.uid(),'JOB_SUBMITTED','Publication consent and moderation pending');
 RETURN p_id;
END $$;
CREATE FUNCTION public.avofis_market_moderate(p_job uuid,p_accept boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT avofis_intake_private.is_admin() OR p_accept IS NULL THEN RETURN false;END IF;
 UPDATE avofis_market_private.job SET status=CASE WHEN p_accept THEN 'PUBLISHED' ELSE 'REJECTED' END,moderated_by=auth.uid(),published_at=CASE WHEN p_accept THEN clock_timestamp() ELSE NULL END WHERE id=p_job AND status='PENDING_MODERATION';
 IF NOT FOUND THEN RETURN false;END IF;
 INSERT INTO avofis_market_private.event(job_id,actor,event,summary) VALUES(p_job,auth.uid(),CASE WHEN p_accept THEN 'PUBLISHED' ELSE 'REJECTED' END,'Moderation decision');
 RETURN true;
END $$;
-- Guest projection deliberately excludes owner IDs, contact info, proposals, contract or work.
CREATE FUNCTION public.avofis_market_public_jobs() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x ORDER BY x.published_at DESC,x.id),'[]'::jsonb) FROM
 (SELECT id,category,title,summary,budget_cents,duration_days,jurisdiction,published_at FROM avofis_market_private.job WHERE status='PUBLISHED' ORDER BY published_at DESC,id LIMIT 100)x
$$;
CREATE FUNCTION public.avofis_market_offer(p_job uuid,p_professional uuid,p_expected integer,p_scope text,p_amount integer,p_days integer,p_accept_rules boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j avofis_market_private.job%ROWTYPE; old avofis_market_private.proposal%ROWTYPE; v integer; n uuid;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_accept_rules IS DISTINCT FROM true OR p_professional IS NULL OR p_expected IS NULL THEN RETURN NULL;END IF;
 SELECT * INTO j FROM avofis_market_private.job WHERE id=p_job FOR UPDATE;
 IF NOT FOUND OR j.status<>'PUBLISHED' OR j.employer=p_professional OR NOT EXISTS(SELECT 1 FROM avofis_market_private.professional WHERE user_id=p_professional AND active AND jurisdiction=j.jurisdiction) THEN RETURN NULL;END IF;
 SELECT * INTO old FROM avofis_market_private.proposal WHERE job_id=p_job AND professional=p_professional ORDER BY version DESC LIMIT 1;
 v:=coalesce(old.version,0);
 IF v<>p_expected OR v>=30 OR (v=0 AND auth.uid()<>p_professional) OR (v>0 AND (auth.uid() NOT IN (j.employer,p_professional) OR old.proposer=auth.uid())) THEN RETURN NULL;END IF;
 INSERT INTO avofis_market_private.proposal(job_id,professional,version,proposer,scope,amount_cents,duration_days,rules_version)
 VALUES(p_job,p_professional,v+1,auth.uid(),btrim(p_scope),p_amount,p_days,'DRAFT-2026-12-13') RETURNING id INTO n;
 INSERT INTO avofis_market_private.event(job_id,actor,event,summary) VALUES(p_job,auth.uid(),'PROPOSAL','Proposal version '||(v+1));
 RETURN n;
END $$;
CREATE FUNCTION public.avofis_market_proposals(p_job uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x ORDER BY x.created_at,x.id),'[]'::jsonb) FROM
 (SELECT p.id,p.professional,p.version,p.scope,p.amount_cents,p.duration_days,p.proposer,p.rules_version,p.created_at FROM avofis_market_private.proposal p JOIN avofis_market_private.job j ON j.id=p.job_id
 WHERE p.job_id=p_job AND avofis_intake_private.password_session() AND (j.employer=auth.uid() OR p.professional=auth.uid()) ORDER BY p.created_at DESC LIMIT 200)x
$$;
CREATE FUNCTION public.avofis_market_accept(p_proposal uuid,p_version integer,p_amount integer,p_accept_rules boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE p avofis_market_private.proposal%ROWTYPE;j avofis_market_private.job%ROWTYPE;c avofis_market_private.contract%ROWTYPE;n uuid;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_accept_rules IS DISTINCT FROM true THEN RETURN NULL;END IF;
 SELECT * INTO p FROM avofis_market_private.proposal WHERE id=p_proposal;
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT * INTO j FROM avofis_market_private.job WHERE id=p.job_id FOR UPDATE;
 IF NOT FOUND OR auth.uid() NOT IN (j.employer,p.professional) OR auth.uid()=p.proposer OR p.version IS DISTINCT FROM p_version OR p.amount_cents IS DISTINCT FROM p_amount THEN RETURN NULL;END IF;
 SELECT * INTO c FROM avofis_market_private.contract WHERE job_id=j.id;
 IF FOUND THEN IF c.proposal_id=p.id AND c.accepted_by=auth.uid() THEN RETURN c.id;END IF;RETURN NULL;END IF;
 IF j.status<>'PUBLISHED' OR p.version<>(SELECT max(version) FROM avofis_market_private.proposal WHERE job_id=j.id AND professional=p.professional) OR NOT EXISTS(SELECT 1 FROM avofis_market_private.professional WHERE user_id=p.professional AND active AND jurisdiction=j.jurisdiction) THEN RETURN NULL;END IF;
 INSERT INTO avofis_market_private.contract(job_id,proposal_id,employer,professional,scope,amount_cents,rules_version,proposed_at,due_at,accepted_by,terms_hash)
 VALUES(j.id,p.id,j.employer,p.professional,p.scope,p.amount_cents,p.rules_version,p.created_at,clock_timestamp()+make_interval(days=>p.duration_days),auth.uid(),sha256(convert_to(jsonb_build_array(j.id,j.employer,p.professional,p.id,p.version,p.scope,p.amount_cents,'EUR',p.duration_days,p.rules_version)::text,'UTF8'))) RETURNING id INTO n;
 UPDATE avofis_market_private.job SET status='CONTRACTED' WHERE id=j.id;
 INSERT INTO avofis_market_private.event(job_id,contract_id,actor,event,summary) VALUES(j.id,n,auth.uid(),'CONTRACTED','Both parties accepted the proposal version');
 RETURN n;
END $$;
CREATE FUNCTION public.avofis_market_submit(p_contract uuid,p_delivery uuid,p_summary text,p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c avofis_market_private.contract%ROWTYPE;d avofis_market_private.delivery%ROWTYPE;v integer;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_delivery IS NULL THEN RETURN NULL;END IF;
 SELECT * INTO c FROM avofis_market_private.contract WHERE id=p_contract AND professional=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT * INTO d FROM avofis_market_private.delivery WHERE id=p_delivery;
 IF FOUND THEN IF d.contract_id=c.id AND d.summary=btrim(p_summary) AND d.body=btrim(p_body) THEN RETURN d.id;END IF;RETURN NULL;END IF;
 IF c.status NOT IN ('ACTIVE','REVISION_REQUESTED') THEN RETURN NULL;END IF;
 SELECT coalesce(max(version),0)+1 INTO v FROM avofis_market_private.delivery WHERE contract_id=c.id;
 IF v>20 THEN RETURN NULL;END IF;
 INSERT INTO avofis_market_private.delivery(id,contract_id,version,summary,body,content_hash,late) VALUES(p_delivery,c.id,v,btrim(p_summary),btrim(p_body),sha256(convert_to(btrim(p_body),'UTF8')),clock_timestamp()>c.due_at);
 UPDATE avofis_market_private.contract SET status='SUBMITTED' WHERE id=c.id;
 INSERT INTO avofis_market_private.event(job_id,contract_id,actor,event,summary) VALUES(c.job_id,c.id,auth.uid(),'SUBMITTED','Delivery version '||v);
 RETURN p_delivery;
END $$;
CREATE FUNCTION public.avofis_market_review(p_contract uuid,p_delivery uuid,p_approve boolean,p_note text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c avofis_market_private.contract%ROWTYPE;latest uuid;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_approve IS NULL OR coalesce(length(btrim(p_note)),0) NOT BETWEEN 3 AND 1000 THEN RETURN false;END IF;
 SELECT * INTO c FROM avofis_market_private.contract WHERE id=p_contract AND employer=auth.uid() FOR UPDATE;
 IF NOT FOUND OR c.status<>'SUBMITTED' THEN RETURN false;END IF;
 SELECT id INTO latest FROM avofis_market_private.delivery WHERE contract_id=c.id ORDER BY version DESC LIMIT 1;
 IF latest IS DISTINCT FROM p_delivery THEN RETURN false;END IF;
 UPDATE avofis_market_private.contract SET status=CASE WHEN p_approve THEN 'PAYMENT_PENDING' ELSE 'REVISION_REQUESTED' END WHERE id=c.id;
 INSERT INTO avofis_market_private.event(job_id,contract_id,actor,event,summary) VALUES(c.job_id,c.id,auth.uid(),CASE WHEN p_approve THEN 'APPROVED' ELSE 'REVISION_REQUESTED' END,btrim(p_note));
 RETURN true;
END $$;
CREATE FUNCTION public.avofis_market_contracts() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT c.id,c.job_id,j.title,c.amount_cents,c.currency,c.due_at,c.status,CASE WHEN c.employer=auth.uid() THEN 'EMPLOYER' ELSE 'PROFESSIONAL' END AS participant FROM avofis_market_private.contract c JOIN avofis_market_private.job j ON j.id=c.job_id WHERE avofis_intake_private.password_session() AND auth.uid() IN (c.employer,c.professional) ORDER BY c.accepted_at DESC LIMIT 100)x
$$;
CREATE FUNCTION public.avofis_market_contract(p_contract uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c avofis_market_private.contract%ROWTYPE;d avofis_market_private.delivery%ROWTYPE;
BEGIN
 IF NOT avofis_intake_private.password_session() THEN RETURN NULL;END IF;
 SELECT * INTO c FROM avofis_market_private.contract WHERE id=p_contract AND auth.uid() IN (employer,professional);
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT * INTO d FROM avofis_market_private.delivery WHERE contract_id=c.id ORDER BY version DESC LIMIT 1;
 RETURN jsonb_build_object('id',c.id,'scope',c.scope,'amount_cents',c.amount_cents,'currency',c.currency,'rules_version',c.rules_version,'accepted_at',c.accepted_at,'due_at',c.due_at,'status',c.status,'participant',CASE WHEN c.employer=auth.uid() THEN 'EMPLOYER' ELSE 'PROFESSIONAL' END,
 'delivery',CASE WHEN d.id IS NULL THEN NULL ELSE jsonb_build_object('id',d.id,'version',d.version,'summary',d.summary,'submitted_at',d.submitted_at,'late',d.late,'body',CASE WHEN auth.uid()=c.professional OR c.status='TEST_RELEASED' THEN d.body ELSE NULL END) END,
 'timeline',(SELECT coalesce(jsonb_agg(x ORDER BY x.created_at,x.id),'[]'::jsonb) FROM (SELECT id,event,summary,created_at FROM avofis_market_private.event WHERE contract_id=c.id ORDER BY created_at DESC LIMIT 200)x));
END $$;
-- Test-only, private, non-RPC settlement. No provider or service_role can invoke.
CREATE FUNCTION avofis_market_private.test_release(p_payment uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE e avofis_market_private.test_payment%ROWTYPE;c avofis_market_private.contract%ROWTYPE;latest uuid;
BEGIN
 SELECT * INTO e FROM avofis_market_private.test_payment WHERE id=p_payment;
 IF NOT FOUND THEN RETURN false;END IF;
 SELECT * INTO c FROM avofis_market_private.contract WHERE id=e.contract_id FOR UPDATE;
 SELECT id INTO latest FROM avofis_market_private.delivery WHERE contract_id=c.id ORDER BY version DESC LIMIT 1;
 IF e.mode<>'TEST' OR e.currency<>'EUR' OR e.amount_cents<>c.amount_cents OR e.delivery_id IS DISTINCT FROM latest THEN RETURN false;END IF;
 IF c.status='TEST_RELEASED' THEN RETURN true;END IF;
 IF c.status<>'PAYMENT_PENDING' THEN RETURN false;END IF;
 UPDATE avofis_market_private.contract SET status='TEST_RELEASED' WHERE id=c.id;
 INSERT INTO avofis_market_private.event(job_id,contract_id,event,summary) VALUES(c.job_id,c.id,'TEST_RELEASED','Synthetic payment and delivery release; no actual funds');
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION avofis_market_private.test_release(uuid) FROM PUBLIC,anon,authenticated,service_role;
DO $$ DECLARE p record;BEGIN
 FOR p IN SELECT oid::regprocedure AS sig,proname FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE 'avofis_market_%' LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',p.sig);
 EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',p.sig);
 IF p.proname='avofis_market_public_jobs' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon',p.sig);END IF;
 END LOOP;
END $$;
COMMIT;
