-- Test-only extension. Never apply to live until tax, professional and provider gates pass.
BEGIN;
CREATE TABLE avofis_market_private.membership_terms(
 version text PRIMARY KEY,body text NOT NULL,body_hash bytea NOT NULL,
 CHECK(body_hash=sha256(convert_to(body,'UTF8')))
);
INSERT INTO avofis_market_private.membership_terms VALUES('DRAFT-2026-12-14',
 'TEST ONLY: annual membership EUR 50; commission 5% of collected service consideration; no live payment; no contact disclosure; professional and tax review required.',
 sha256(convert_to('TEST ONLY: annual membership EUR 50; commission 5% of collected service consideration; no live payment; no contact disclosure; professional and tax review required.','UTF8')));
CREATE TABLE avofis_market_private.membership_consent(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES auth.users(id),
 version text NOT NULL REFERENCES avofis_market_private.membership_terms(version),body_hash bytea NOT NULL,
 accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(user_id,version,body_hash)
);
CREATE TABLE avofis_market_private.membership_payment(
 id uuid PRIMARY KEY,consent_id uuid NOT NULL REFERENCES avofis_market_private.membership_consent(id),
 amount_cents integer NOT NULL CHECK(amount_cents=5000),currency text NOT NULL CHECK(currency='EUR'),
 mode text NOT NULL CHECK(mode='TEST'),provider_account text NOT NULL,provider_event text NOT NULL,provider_payment text NOT NULL,
 verified_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(provider_account,provider_event),UNIQUE(provider_account,provider_payment)
);
CREATE TABLE avofis_market_private.membership_period(
 payment_id uuid PRIMARY KEY REFERENCES avofis_market_private.membership_payment(id),user_id uuid NOT NULL REFERENCES auth.users(id),
 starts_at timestamptz NOT NULL,ends_at timestamptz NOT NULL,revoked_at timestamptz,CHECK(ends_at>starts_at)
);
CREATE INDEX member_period_owner ON avofis_market_private.membership_period(user_id,ends_at);
CREATE TABLE avofis_market_private.fee_clearance(
 user_id uuid PRIMARY KEY REFERENCES avofis_market_private.professional(user_id),approved_by uuid NOT NULL REFERENCES auth.users(id),
 review_reference text NOT NULL CHECK(length(btrim(review_reference)) BETWEEN 5 AND 180),
 approved_at timestamptz NOT NULL DEFAULT clock_timestamp(),enabled boolean NOT NULL
);
CREATE TABLE avofis_market_private.professional_listing(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),professional uuid NOT NULL REFERENCES avofis_market_private.professional(user_id),
 category text NOT NULL CHECK(category IN ('LEGAL_RESEARCH','DOCUMENT_REVIEW','DRAFTING','TRANSLATION','COMPLIANCE','OTHER_LEGAL')),
 summary text NOT NULL CHECK(length(btrim(summary)) BETWEEN 10 AND 2000),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','PUBLISHED','REJECTED')),created_at timestamptz DEFAULT clock_timestamp(),UNIQUE(professional,category)
);
CREATE TABLE avofis_market_private.split_evidence(
 id uuid PRIMARY KEY,contract_id uuid NOT NULL UNIQUE REFERENCES avofis_market_private.contract(id),
 payment_id uuid NOT NULL UNIQUE REFERENCES avofis_market_private.test_payment(id),
 gross_cents integer NOT NULL CHECK(gross_cents>0),fee_cents integer NOT NULL CHECK(fee_cents>=0),
 net_cents integer NOT NULL CHECK(net_cents>=0),currency text NOT NULL CHECK(currency='EUR'),mode text NOT NULL CHECK(mode='TEST'),
 provider_account text NOT NULL,provider_event text NOT NULL,provider_payment text NOT NULL,
 fee_reference text NOT NULL,professional_reference text NOT NULL,verified_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(fee_cents=round(gross_cents::numeric*5/100)::integer),CHECK(net_cents+fee_cents=gross_cents),
 UNIQUE(provider_account,provider_event),UNIQUE(provider_account,provider_payment),UNIQUE(provider_account,fee_reference),UNIQUE(provider_account,professional_reference)
);
-- Balanced, test-only subledger. No client principal booked as platform income.
CREATE TABLE avofis_market_private.journal(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),source_kind text NOT NULL CHECK(source_kind IN ('MEMBERSHIP','COMMISSION')),
 source_id uuid NOT NULL,entry_kind text NOT NULL CHECK(entry_kind IN ('PAYMENT','REVERSAL','REVENUE_RECOGNITION')),
 debit_account text NOT NULL,credit_account text NOT NULL,amount_cents integer NOT NULL CHECK(amount_cents>0),
 currency text NOT NULL DEFAULT 'EUR' CHECK(currency='EUR'),mode text NOT NULL DEFAULT 'TEST' CHECK(mode='TEST'),
 posted_at timestamptz NOT NULL DEFAULT clock_timestamp(),CHECK(debit_account<>credit_account),
 UNIQUE(source_kind,source_id,entry_kind)
);
ALTER TABLE avofis_market_private.proposal ADD COLUMN reviewed boolean NOT NULL DEFAULT false;
ALTER TABLE avofis_market_private.delivery ADD COLUMN reviewed boolean NOT NULL DEFAULT false;
DO $$ DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['membership_terms','membership_consent','membership_payment','membership_period','fee_clearance','professional_listing','split_evidence','journal'] LOOP
 EXECUTE format('ALTER TABLE avofis_market_private.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE avofis_market_private.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON avofis_market_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
END LOOP;END $$;
CREATE FUNCTION avofis_market_private.member(p_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM avofis_market_private.membership_period WHERE user_id=p_user AND starts_at<=now() AND ends_at>now() AND revoked_at IS NULL)
$$;
CREATE FUNCTION public.avofis_market_membership_terms() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('version',version,'body',body,'hash',encode(body_hash,'hex'),'annual_cents',5000,'commission_bps',500,'currency','EUR','mode','TEST') FROM avofis_market_private.membership_terms WHERE version='DRAFT-2026-12-14'
$$;
CREATE FUNCTION public.avofis_market_membership_accept(p_version text,p_hash text,p_accept boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n uuid;t avofis_market_private.membership_terms%ROWTYPE;
BEGIN
 IF NOT avofis_intake_private.password_session() OR p_accept IS DISTINCT FROM true THEN RETURN NULL;END IF;
 SELECT * INTO t FROM avofis_market_private.membership_terms WHERE version=p_version AND version='DRAFT-2026-12-14' AND encode(body_hash,'hex')=p_hash;
 IF NOT FOUND THEN RETURN NULL;END IF;
 INSERT INTO avofis_market_private.membership_consent(user_id,version,body_hash) VALUES(auth.uid(),t.version,t.body_hash) ON CONFLICT DO NOTHING;
 SELECT id INTO n FROM avofis_market_private.membership_consent WHERE user_id=auth.uid() AND version=t.version AND body_hash=t.body_hash;
 RETURN n;
END $$;
CREATE FUNCTION public.avofis_market_membership_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT CASE WHEN NOT avofis_intake_private.verified_customer() THEN NULL ELSE jsonb_build_object('active',avofis_market_private.member(auth.uid()),'expires_at',(SELECT max(ends_at) FROM avofis_market_private.membership_period WHERE user_id=auth.uid() AND revoked_at IS NULL),'mode','TEST','annual_cents',5000,'commission_bps',500) END
$$;
-- Private evidence only. Test membership never enables live access.
CREATE FUNCTION avofis_market_private.activate_test_membership(p_payment uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE e avofis_market_private.membership_payment%ROWTYPE;a avofis_market_private.membership_consent%ROWTYPE;s timestamptz;
BEGIN
 SELECT * INTO e FROM avofis_market_private.membership_payment WHERE id=p_payment;
 IF NOT FOUND OR e.mode<>'TEST' OR e.amount_cents<>5000 OR e.currency<>'EUR' THEN RETURN false;END IF;
 SELECT * INTO a FROM avofis_market_private.membership_consent WHERE id=e.consent_id;
 IF NOT FOUND OR a.version<>'DRAFT-2026-12-14' OR a.accepted_at>e.verified_at THEN RETURN false;END IF;
 PERFORM 1 FROM auth.users WHERE id=a.user_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM avofis_market_private.membership_period WHERE payment_id=p_payment) THEN RETURN true;END IF;
 SELECT greatest(clock_timestamp(),coalesce(max(ends_at),clock_timestamp())) INTO s FROM avofis_market_private.membership_period WHERE user_id=a.user_id AND revoked_at IS NULL;
 INSERT INTO avofis_market_private.membership_period VALUES(p_payment,a.user_id,s,s+interval '1 year',NULL);
 INSERT INTO avofis_market_private.journal(source_kind,source_id,entry_kind,debit_account,credit_account,amount_cents)
 VALUES('MEMBERSHIP',p_payment,'PAYMENT','PSP_CLEARING','MEMBERSHIP_DEFERRED',5000);
 RETURN true;
END $$;
CREATE FUNCTION public.avofis_market_fee_clearance(p_user uuid,p_reference text,p_enabled boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT avofis_intake_private.is_admin() OR p_enabled IS NULL OR coalesce(length(btrim(p_reference)),0) NOT BETWEEN 5 AND 180 THEN RETURN false;END IF;
 INSERT INTO avofis_market_private.fee_clearance VALUES(p_user,auth.uid(),btrim(p_reference),clock_timestamp(),p_enabled)
 ON CONFLICT(user_id) DO UPDATE SET approved_by=auth.uid(),review_reference=EXCLUDED.review_reference,approved_at=clock_timestamp(),enabled=EXCLUDED.enabled;
 RETURN true;
END $$;
-- Guest and free members see only controlled topic categories, never submitted title or identity.
CREATE OR REPLACE FUNCTION public.avofis_market_public_jobs() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT category,count(*) AS listings FROM avofis_market_private.job WHERE status='PUBLISHED' GROUP BY category ORDER BY category)x
$$;
CREATE FUNCTION public.avofis_market_member_jobs() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT id,category,title,summary,budget_cents,duration_days,jurisdiction FROM avofis_market_private.job WHERE status='PUBLISHED' AND avofis_intake_private.password_session() AND avofis_market_private.member(auth.uid()) ORDER BY published_at DESC,id LIMIT 100)x
$$;
CREATE FUNCTION public.avofis_market_public_professionals() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT l.category,count(*) AS listings FROM avofis_market_private.professional_listing l JOIN avofis_market_private.professional p ON p.user_id=l.professional WHERE l.status='PUBLISHED' AND p.active AND avofis_market_private.member(p.user_id) GROUP BY l.category ORDER BY l.category)x
$$;
CREATE FUNCTION public.avofis_market_member_professionals() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT l.id,l.category,l.summary,p.jurisdiction FROM avofis_market_private.professional_listing l JOIN avofis_market_private.professional p ON p.user_id=l.professional WHERE l.status='PUBLISHED' AND p.active AND avofis_market_private.member(p.user_id) AND avofis_intake_private.password_session() AND avofis_market_private.member(auth.uid()) ORDER BY l.created_at DESC LIMIT 100)x
$$;
CREATE FUNCTION public.avofis_market_list_professional(p_category text,p_summary text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n uuid;
BEGIN
 IF NOT avofis_intake_private.password_session() OR NOT avofis_market_private.member(auth.uid()) OR NOT EXISTS(SELECT 1 FROM avofis_market_private.professional WHERE user_id=auth.uid() AND active) THEN RETURN NULL;END IF;
 INSERT INTO avofis_market_private.professional_listing(professional,category,summary) VALUES(auth.uid(),p_category,btrim(p_summary)) RETURNING id INTO n;
 RETURN n;
END $$;
CREATE FUNCTION public.avofis_market_moderate_listing(p_id uuid,p_accept boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT avofis_intake_private.is_admin() OR p_accept IS NULL THEN RETURN false;END IF;
 UPDATE avofis_market_private.professional_listing SET status=CASE WHEN p_accept THEN 'PUBLISHED' ELSE 'REJECTED' END WHERE id=p_id AND status='PENDING';
 RETURN FOUND;
END $$;
-- Remove legacy un-gated RPCs; keep internal implementation for controlled wrappers.
ALTER FUNCTION public.avofis_market_create_job(uuid,text,text,text,integer,integer,text,boolean) SET SCHEMA avofis_market_private;
ALTER FUNCTION public.avofis_market_offer(uuid,uuid,integer,text,integer,integer,boolean) SET SCHEMA avofis_market_private;
ALTER FUNCTION public.avofis_market_accept(uuid,integer,integer,boolean) SET SCHEMA avofis_market_private;
ALTER FUNCTION public.avofis_market_proposals(uuid) SET SCHEMA avofis_market_private;
ALTER FUNCTION public.avofis_market_review(uuid,uuid,boolean,text) SET SCHEMA avofis_market_private;
ALTER FUNCTION public.avofis_market_contract(uuid) SET SCHEMA avofis_market_private;
CREATE FUNCTION public.avofis_market_create_job(p_id uuid,p_category text,p_title text,p_summary text,p_budget integer,p_days integer,p_jurisdiction text,p_consent boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT avofis_market_private.member(auth.uid()) THEN RETURN NULL;END IF;
 RETURN avofis_market_private.avofis_market_create_job(p_id,p_category,p_title,p_summary,p_budget,p_days,p_jurisdiction,p_consent);
END $$;
-- Counterparty identified via per-proposal opaque handle, never auth user UUID.
CREATE FUNCTION public.avofis_market_offer_v2(p_job uuid,p_prior uuid,p_expected integer,p_scope text,p_amount integer,p_days integer,p_accept_rules boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j avofis_market_private.job%ROWTYPE;p avofis_market_private.proposal%ROWTYPE;pro uuid;
BEGIN
 IF NOT avofis_intake_private.password_session() OR NOT avofis_market_private.member(auth.uid()) THEN RETURN NULL;END IF;
 SELECT * INTO j FROM avofis_market_private.job WHERE id=p_job FOR UPDATE;
 IF NOT FOUND OR NOT avofis_market_private.member(j.employer) THEN RETURN NULL;END IF;
 IF p_prior IS NULL THEN pro:=auth.uid();IF p_expected IS DISTINCT FROM 0 THEN RETURN NULL;END IF;
 ELSE SELECT * INTO p FROM avofis_market_private.proposal WHERE id=p_prior AND job_id=p_job AND reviewed;
 IF NOT FOUND OR p.version IS DISTINCT FROM p_expected OR auth.uid() NOT IN (j.employer,p.professional) THEN RETURN NULL;END IF;pro:=p.professional;END IF;
 IF NOT avofis_market_private.member(pro) OR NOT EXISTS(SELECT 1 FROM avofis_market_private.fee_clearance WHERE user_id=pro AND enabled) THEN RETURN NULL;END IF;
 RETURN avofis_market_private.avofis_market_offer(p_job,pro,p_expected,p_scope,p_amount,p_days,p_accept_rules);
END $$;
CREATE FUNCTION public.avofis_market_review_content(p_type text,p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RETURN false;END IF;
 IF p_type='PROPOSAL' THEN UPDATE avofis_market_private.proposal SET reviewed=true WHERE id=p_id AND NOT reviewed;
 ELSIF p_type='DELIVERY' THEN UPDATE avofis_market_private.delivery SET reviewed=true WHERE id=p_id AND NOT reviewed;
 ELSE RETURN false;END IF;
 RETURN FOUND;
END $$;
CREATE FUNCTION public.avofis_market_proposals(p_job uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT p.id,p.version,p.scope,p.amount_cents,p.duration_days,p.proposer=auth.uid() AS mine,p.reviewed,p.rules_version FROM avofis_market_private.proposal p JOIN avofis_market_private.job j ON j.id=p.job_id WHERE p.job_id=p_job AND avofis_intake_private.password_session() AND avofis_market_private.member(auth.uid()) AND (j.employer=auth.uid() OR p.professional=auth.uid()) AND (p.reviewed OR p.proposer=auth.uid()) ORDER BY p.created_at DESC LIMIT 200)x
$$;
CREATE FUNCTION public.avofis_market_accept(p_proposal uuid,p_version integer,p_amount integer,p_accept_rules boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE p avofis_market_private.proposal%ROWTYPE;j avofis_market_private.job%ROWTYPE;
BEGIN
 IF NOT avofis_market_private.member(auth.uid()) THEN RETURN NULL;END IF;
 SELECT * INTO p FROM avofis_market_private.proposal WHERE id=p_proposal AND reviewed;
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT * INTO j FROM avofis_market_private.job WHERE id=p.job_id FOR UPDATE;
 IF NOT avofis_market_private.member(j.employer) OR NOT avofis_market_private.member(p.professional) OR NOT EXISTS(SELECT 1 FROM avofis_market_private.fee_clearance WHERE user_id=p.professional AND enabled) THEN RETURN NULL;END IF;
 RETURN avofis_market_private.avofis_market_accept(p_proposal,p_version,p_amount,p_accept_rules);
END $$;
-- Existing contracts remain accessible to their own parties after membership expiry.
-- Employer sees reviewed summary only; no unreviewed delivery, no identity in response.
CREATE FUNCTION public.avofis_market_contract(p_contract uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb;d avofis_market_private.delivery%ROWTYPE;
BEGIN
 r:=avofis_market_private.avofis_market_contract(p_contract);
 IF r IS NULL THEN RETURN NULL;END IF;
 IF r->>'participant'='EMPLOYER' AND r->'delivery'->>'id' IS NOT NULL THEN
 SELECT * INTO d FROM avofis_market_private.delivery WHERE id=(r->'delivery'->>'id')::uuid;
 IF NOT d.reviewed THEN r:=jsonb_set(r,'{delivery}','null'::jsonb);END IF;
 END IF;
 RETURN r;
END $$;
CREATE FUNCTION public.avofis_market_review(p_contract uuid,p_delivery uuid,p_approve boolean,p_note text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM avofis_market_private.delivery WHERE id=p_delivery AND contract_id=p_contract AND reviewed) THEN RETURN false;END IF;
 -- No unrestricted counterparty communication in timeline.
 IF p_note NOT IN ('APPROVED','SCOPE_REVISION','QUALITY_REVISION','INCOMPLETE') THEN RETURN false;END IF;
 RETURN avofis_market_private.avofis_market_review(p_contract,p_delivery,p_approve,p_note);
END $$;
-- Test-only evidence: PSP sends fee to portal and remaining amount to professional.
-- No service principal enters the portal ledger. No fee VAT or PSP fee assumption.
ALTER FUNCTION avofis_market_private.test_release(uuid) RENAME TO legacy_test_release;
CREATE FUNCTION avofis_market_private.test_release(p_split uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE e avofis_market_private.split_evidence%ROWTYPE;c avofis_market_private.contract%ROWTYPE;p avofis_market_private.test_payment%ROWTYPE;
BEGIN
 SELECT * INTO e FROM avofis_market_private.split_evidence WHERE id=p_split;
 IF NOT FOUND THEN RETURN false;END IF;
 SELECT * INTO c FROM avofis_market_private.contract WHERE id=e.contract_id FOR UPDATE;
 SELECT * INTO p FROM avofis_market_private.test_payment WHERE id=e.payment_id;
 IF NOT FOUND OR p.contract_id<>c.id OR e.gross_cents<>c.amount_cents OR p.amount_cents<>e.gross_cents OR p.provider_event<>e.provider_event OR p.provider_payment<>e.provider_payment OR NOT EXISTS(SELECT 1 FROM avofis_market_private.delivery WHERE id=p.delivery_id AND reviewed) THEN RETURN false;END IF;
 IF NOT avofis_market_private.legacy_test_release(p.id) THEN RETURN false;END IF;
 IF e.fee_cents>0 THEN INSERT INTO avofis_market_private.journal(source_kind,source_id,entry_kind,debit_account,credit_account,amount_cents) VALUES('COMMISSION',e.id,'PAYMENT','PSP_CLEARING','COMMISSION_PENDING_TAX',e.fee_cents) ON CONFLICT DO NOTHING;END IF;
 RETURN true;
END $$;
-- Explicit admin read of identity only for necessary moderation, not participant projections.
CREATE FUNCTION public.avofis_market_admin_identity(p_job uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb;
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RETURN NULL;END IF;
 SELECT jsonb_build_object('employer',j.employer,'employer_email',u.email,'employer_phone',u.phone,'proposals',(SELECT coalesce(jsonb_agg(jsonb_build_object('proposal_id',p.id,'professional',p.professional,'email',a.email,'phone',a.phone,'scope',p.scope,'reviewed',p.reviewed)),'[]'::jsonb) FROM avofis_market_private.proposal p JOIN auth.users a ON a.id=p.professional WHERE p.job_id=j.id)) INTO r FROM avofis_market_private.job j JOIN auth.users u ON u.id=j.employer WHERE j.id=p_job;
 RETURN r;
END $$;
-- All internal routines private, even if originally moved from public.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA avofis_market_private FROM PUBLIC,anon,authenticated,service_role;
DO $$ DECLARE p record;BEGIN
 FOR p IN SELECT oid::regprocedure AS sig,proname FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE 'avofis_market_%' LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',p.sig);
 EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',p.sig);
 IF p.proname IN ('avofis_market_public_jobs','avofis_market_public_professionals','avofis_market_membership_terms') THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon',p.sig);END IF;
 END LOOP;
END $$;
COMMIT;
