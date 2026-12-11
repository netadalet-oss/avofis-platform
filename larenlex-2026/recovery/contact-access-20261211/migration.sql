-- Expand customer verification to actual verified email OR phone; keep admin verification requirements unchanged.
CREATE OR REPLACE FUNCTION avofis_intake_private.verified_customer() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT auth.uid() IS NOT NULL AND COALESCE(auth.jwt()->>'is_anonymous','false')='false'
 AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=auth.uid() AND (u.email_confirmed_at IS NOT NULL OR u.phone_confirmed_at IS NOT NULL))
$fn$;
-- Separate access release from payment, invoice, or formal service acceptance.
CREATE TABLE avofis_intake_private.approved_files(
 intake_id uuid PRIMARY KEY REFERENCES public.avofis_intake(id),
 owner_id uuid NOT NULL REFERENCES auth.users(id),
 case_number text NOT NULL UNIQUE CHECK(case_number ~ '^AV-[0-9A-F]{24}$'),
 code_hash bytea, expires_at timestamptz, claimed_at timestamptz,
 subject text NOT NULL,customer_message text NOT NULL,document_title text NOT NULL DEFAULT '',document_text text NOT NULL DEFAULT '',
 issued_by uuid NOT NULL,issued_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE avofis_intake_private.approved_file_audit(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),intake_id uuid NOT NULL REFERENCES public.avofis_intake(id),actor uuid NOT NULL,action text NOT NULL CHECK(action IN ('ISSUED','CLAIMED')),occurred_at timestamptz NOT NULL DEFAULT clock_timestamp());
ALTER TABLE avofis_intake_private.approved_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE avofis_intake_private.approved_files FORCE ROW LEVEL SECURITY;
ALTER TABLE avofis_intake_private.approved_file_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE avofis_intake_private.approved_file_audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON avofis_intake_private.approved_files,avofis_intake_private.approved_file_audit FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.avofis_issue_approved_file(p_id uuid,p_revision integer,p_release_document boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE r public.avofis_intake%ROWTYPE;w public.avofis_intake_work%ROWTYPE;n text;c text;
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501';END IF;
 SELECT * INTO r FROM public.avofis_intake WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.revision<>p_revision OR r.state NOT IN ('PROCESSING','ANSWERED') OR char_length(btrim(r.customer_message))<3 THEN RAISE EXCEPTION 'save positive response first' USING ERRCODE='22023';END IF;
 IF p_release_document IS TRUE THEN SELECT * INTO w FROM public.avofis_intake_work WHERE intake_id=p_id;IF NOT FOUND OR coalesce(length(btrim(w.document_text)),0)=0 THEN RAISE EXCEPTION 'document missing';END IF; END IF;
 n:='AV-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24));c:=replace(gen_random_uuid()::text,'-','');
 INSERT INTO avofis_intake_private.approved_files(intake_id,owner_id,case_number,code_hash,expires_at,subject,customer_message,document_title,document_text,issued_by)
 VALUES(r.id,r.owner_id,n,sha256(convert_to(c,'UTF8')),clock_timestamp()+interval '7 days',r.subject,r.customer_message,coalesce(w.document_title,''),coalesce(w.document_text,''),auth.uid())
 ON CONFLICT(intake_id) DO UPDATE SET code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,claimed_at=NULL,subject=EXCLUDED.subject,customer_message=EXCLUDED.customer_message,document_title=EXCLUDED.document_title,document_text=EXCLUDED.document_text,issued_by=EXCLUDED.issued_by,issued_at=clock_timestamp()
 RETURNING case_number INTO n;
 INSERT INTO avofis_intake_private.approved_file_audit(intake_id,actor,action) VALUES(r.id,auth.uid(),'ISSUED');
 RETURN jsonb_build_object('case_number',n,'code',c);
END $fn$;
CREATE FUNCTION public.avofis_claim_approved_file(p_number text,p_code text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE rid uuid;
BEGIN
 IF NOT avofis_intake_private.verified_customer() OR p_number IS NULL OR p_code IS NULL OR p_number !~ '^AV-[0-9A-F]{24}$' OR p_code !~ '^[0-9a-f]{32}$' THEN RETURN false;END IF;
 UPDATE avofis_intake_private.approved_files SET claimed_at=clock_timestamp(),code_hash=NULL,expires_at=NULL WHERE case_number=p_number AND owner_id=auth.uid() AND claimed_at IS NULL AND expires_at>clock_timestamp() AND code_hash=sha256(convert_to(p_code,'UTF8')) RETURNING intake_id INTO rid;
 IF rid IS NULL THEN RETURN false;END IF;
 INSERT INTO avofis_intake_private.approved_file_audit(intake_id,actor,action) VALUES(rid,auth.uid(),'CLAIMED');RETURN true;
END $fn$;
CREATE FUNCTION public.avofis_my_approved_files() RETURNS TABLE(case_number text,subject text,customer_message text,document_title text,document_text text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT f.case_number,f.subject,f.customer_message,f.document_title,f.document_text FROM avofis_intake_private.approved_files f WHERE avofis_intake_private.verified_customer() AND f.owner_id=auth.uid() AND f.claimed_at IS NOT NULL ORDER BY f.issued_at DESC LIMIT 100
$fn$;
REVOKE ALL ON FUNCTION public.avofis_issue_approved_file(uuid,integer,boolean),public.avofis_claim_approved_file(text,text),public.avofis_my_approved_files() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_issue_approved_file(uuid,integer,boolean),public.avofis_claim_approved_file(text,text),public.avofis_my_approved_files() TO authenticated;
