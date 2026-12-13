-- Test-only finance controls; no production provider or real invoices.
BEGIN;
CREATE TABLE avofis_market_private.market_manager(
 user_id uuid PRIMARY KEY REFERENCES auth.users(id),identity_access boolean NOT NULL DEFAULT false,finance_access boolean NOT NULL DEFAULT false
);
CREATE TABLE avofis_market_private.identity_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),job_id uuid NOT NULL REFERENCES avofis_market_private.job(id),
 actor uuid NOT NULL REFERENCES auth.users(id),purpose text NOT NULL CHECK(length(btrim(purpose)) BETWEEN 10 AND 300),
 accessed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE avofis_market_private.refund_evidence(
 id uuid PRIMARY KEY,member_payment_id uuid UNIQUE REFERENCES avofis_market_private.membership_payment(id),
 split_id uuid UNIQUE REFERENCES avofis_market_private.split_evidence(id),
 gross_refund_cents integer NOT NULL CHECK(gross_refund_cents>0),portal_refund_cents integer NOT NULL CHECK(portal_refund_cents>=0),
 professional_refund_cents integer NOT NULL CHECK(professional_refund_cents>=0),
 currency text NOT NULL CHECK(currency='EUR'),mode text NOT NULL CHECK(mode='TEST'),
 provider_account text NOT NULL,provider_event text NOT NULL,provider_refund text NOT NULL,verified_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((member_payment_id IS NOT NULL)::int+(split_id IS NOT NULL)::int=1),
 CHECK(gross_refund_cents=portal_refund_cents+professional_refund_cents),
 UNIQUE(provider_account,provider_event),UNIQUE(provider_account,provider_refund)
);
DO $$ DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['market_manager','identity_audit','refund_evidence'] LOOP
 EXECUTE format('ALTER TABLE avofis_market_private.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE avofis_market_private.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON avofis_market_private.%I FROM PUBLIC,anon,authenticated,service_role',t);
END LOOP;END $$;
CREATE FUNCTION avofis_market_private.manager_access(p_identity boolean) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT avofis_intake_private.is_admin() AND EXISTS(SELECT 1 FROM avofis_market_private.market_manager WHERE user_id=auth.uid() AND CASE WHEN p_identity THEN identity_access ELSE finance_access END)
$$;
-- Move old identity access out of exposed schema, require explicit marketplace assignment and audit purpose.
ALTER FUNCTION public.avofis_market_admin_identity(uuid) SET SCHEMA avofis_market_private;
CREATE FUNCTION public.avofis_market_admin_identity_v2(p_job uuid,p_purpose text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb;
BEGIN
 IF NOT avofis_market_private.manager_access(true) OR coalesce(length(btrim(p_purpose)),0) NOT BETWEEN 10 AND 300 THEN RETURN NULL;END IF;
 r:=avofis_market_private.avofis_market_admin_identity(p_job);
 IF r IS NOT NULL THEN INSERT INTO avofis_market_private.identity_audit(job_id,actor,purpose) VALUES(p_job,auth.uid(),btrim(p_purpose));END IF;
 RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.avofis_market_public_jobs() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT category,count(*) AS listings FROM avofis_market_private.job WHERE status='PUBLISHED' AND avofis_market_private.member(employer) GROUP BY category ORDER BY category)x
$$;
CREATE OR REPLACE FUNCTION public.avofis_market_member_jobs() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT id,category,title,summary,budget_cents,duration_days,jurisdiction FROM avofis_market_private.job WHERE status='PUBLISHED' AND avofis_market_private.member(employer) AND avofis_intake_private.password_session() AND avofis_market_private.member(auth.uid()) ORDER BY published_at DESC,id LIMIT 100)x
$$;
-- Full refunds only, test evidence supplied by isolated database administrator.
CREATE FUNCTION avofis_market_private.apply_test_refund(p_refund uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE e avofis_market_private.refund_evidence%ROWTYPE;m avofis_market_private.membership_payment%ROWTYPE;s avofis_market_private.split_evidence%ROWTYPE;j avofis_market_private.journal%ROWTYPE;k text;src uuid;
BEGIN
 SELECT * INTO e FROM avofis_market_private.refund_evidence WHERE id=p_refund FOR UPDATE;
 IF NOT FOUND OR e.mode<>'TEST' THEN RETURN false;END IF;
 IF e.member_payment_id IS NOT NULL THEN
  SELECT * INTO m FROM avofis_market_private.membership_payment WHERE id=e.member_payment_id FOR UPDATE;
  IF NOT FOUND OR m.provider_account<>e.provider_account OR e.gross_refund_cents<>m.amount_cents OR e.portal_refund_cents<>m.amount_cents OR e.professional_refund_cents<>0 THEN RETURN false;END IF;
  k:='MEMBERSHIP';src:=m.id;
 ELSE
  SELECT * INTO s FROM avofis_market_private.split_evidence WHERE id=e.split_id FOR UPDATE;
  IF NOT FOUND OR s.provider_account<>e.provider_account OR e.gross_refund_cents<>s.gross_cents OR e.portal_refund_cents<>s.fee_cents OR e.professional_refund_cents<>s.net_cents THEN RETURN false;END IF;
  k:='COMMISSION';src:=s.id;
 END IF;
 SELECT * INTO j FROM avofis_market_private.journal WHERE source_kind=k AND source_id=src AND entry_kind='PAYMENT' FOR UPDATE;
 IF NOT FOUND OR j.amount_cents<>e.portal_refund_cents THEN RETURN false;END IF;
 IF EXISTS(SELECT 1 FROM avofis_market_private.journal WHERE source_kind=k AND source_id=src AND entry_kind='REVERSAL') THEN RETURN true;END IF;
 IF k='MEMBERSHIP' THEN UPDATE avofis_market_private.membership_period SET revoked_at=clock_timestamp() WHERE payment_id=src AND revoked_at IS NULL;END IF;
 INSERT INTO avofis_market_private.journal(source_kind,source_id,entry_kind,debit_account,credit_account,amount_cents)
 VALUES(k,src,'REVERSAL',j.credit_account,j.debit_account,j.amount_cents);
 RETURN true;
END $$;
CREATE FUNCTION public.avofis_market_finance_summary() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb;
BEGIN
 IF NOT avofis_market_private.manager_access(false) THEN RETURN NULL;END IF;
 SELECT jsonb_build_object('mode','TEST','currency','EUR','membership_receipts_cents',coalesce(sum(amount_cents) FILTER(WHERE source_kind='MEMBERSHIP' AND entry_kind='PAYMENT'),0),
 'membership_refunds_cents',coalesce(sum(amount_cents) FILTER(WHERE source_kind='MEMBERSHIP' AND entry_kind='REVERSAL'),0),
 'commission_receipts_cents',coalesce(sum(amount_cents) FILTER(WHERE source_kind='COMMISSION' AND entry_kind='PAYMENT'),0),
 'commission_refunds_cents',coalesce(sum(amount_cents) FILTER(WHERE source_kind='COMMISSION' AND entry_kind='REVERSAL'),0),
 'net_platform_receipts_cents',coalesce(sum(CASE WHEN entry_kind='PAYMENT' THEN amount_cents WHEN entry_kind='REVERSAL' THEN -amount_cents ELSE 0 END),0),
 'service_gross_cents',(SELECT coalesce(sum(gross_cents),0) FROM avofis_market_private.split_evidence WHERE EXISTS(SELECT 1 FROM avofis_market_private.journal j WHERE j.source_kind='COMMISSION' AND j.source_id=split_evidence.id AND j.entry_kind='PAYMENT')),
 'professional_share_cents',(SELECT coalesce(sum(net_cents),0) FROM avofis_market_private.split_evidence WHERE EXISTS(SELECT 1 FROM avofis_market_private.journal j WHERE j.source_kind='COMMISSION' AND j.source_id=split_evidence.id AND j.entry_kind='PAYMENT')),
 'tax_status','PENDING_REVIEW') INTO r FROM avofis_market_private.journal;
 RETURN r;
END $$;
CREATE FUNCTION public.avofis_market_finance_journal(p_after timestamptz,p_before timestamptz) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NOT avofis_market_private.manager_access(false) OR p_after IS NULL OR p_before IS NULL OR p_before<=p_after OR p_before-p_after>interval '366 days' THEN RETURN NULL;END IF;
 RETURN (SELECT coalesce(jsonb_agg(x ORDER BY x.posted_at,x.id),'[]'::jsonb) FROM(SELECT id,source_kind,source_id,entry_kind,debit_account,credit_account,amount_cents,currency,mode,posted_at FROM avofis_market_private.journal WHERE posted_at>=p_after AND posted_at<p_before ORDER BY posted_at,id LIMIT 1000)x);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA avofis_market_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.avofis_market_admin_identity_v2(uuid,text),public.avofis_market_finance_summary(),public.avofis_market_finance_journal(timestamptz,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.avofis_market_admin_identity_v2(uuid,text),public.avofis_market_finance_summary(),public.avofis_market_finance_journal(timestamptz,timestamptz) TO authenticated;
COMMIT;
