-- Additive private intake and working editor, AVOfis database only.
CREATE SCHEMA avofis_intake_private;
REVOKE ALL ON SCHEMA avofis_intake_private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA avofis_intake_private TO authenticated;
CREATE FUNCTION avofis_intake_private.verified_customer() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT auth.uid() IS NOT NULL AND COALESCE(auth.jwt()->>'is_anonymous','false')='false'
 AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=auth.uid() AND u.email_confirmed_at IS NOT NULL)
$fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.verified_customer() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION avofis_intake_private.verified_customer() TO authenticated;
CREATE FUNCTION avofis_intake_private.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $fn$
 SELECT avofis_intake_private.verified_customer() AND (SELECT auth.jwt()->>'aal')='aal2'
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role IN ('admin','super_admin'))
$fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.is_admin() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION avofis_intake_private.is_admin() TO authenticated;
CREATE TABLE public.avofis_intake(
 id uuid PRIMARY KEY,
 owner_id uuid NOT NULL REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 module_code text NOT NULL CHECK(module_code IN ('M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12','M13','M16','M17','M18','M19','M20','M21','M22','M24')),
 country text NOT NULL CHECK(country IN ('NL','DE','BE','TR','EU','OTHER','UNKNOWN')),
 service_reference text NOT NULL DEFAULT '' CHECK(length(service_reference)<=160),
 subject text NOT NULL CHECK(length(btrim(subject)) BETWEEN 3 AND 180),
 request_text text NOT NULL CHECK(length(btrim(request_text)) BETWEEN 10 AND 2000),
 state text NOT NULL DEFAULT 'RECEIVED' CHECK(state IN ('RECEIVED','REVIEW','NEEDS_INFO','PROCESSING','ANSWERED','CLOSED')),
 customer_message text NOT NULL DEFAULT '' CHECK(length(customer_message)<=4000),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX avofis_intake_owner_date ON public.avofis_intake(owner_id,created_at DESC,id);
CREATE INDEX avofis_intake_state_date ON public.avofis_intake(state,created_at DESC,id);
CREATE TABLE public.avofis_intake_work(
 intake_id uuid PRIMARY KEY REFERENCES public.avofis_intake(id),
 module_code text NOT NULL CHECK(module_code IN ('M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12','M13','M14','M15','M16','M17','M18','M19','M20','M21','M22','M23','M24','M25')),
 country text NOT NULL CHECK(country IN ('NL','DE','BE','TR','EU','OTHER','UNKNOWN')),
 service_reference text NOT NULL DEFAULT '' CHECK(length(service_reference)<=160),
 working_subject text NOT NULL CHECK(length(btrim(working_subject)) BETWEEN 3 AND 180),
 working_text text NOT NULL CHECK(length(working_text)<=20000),
 document_title text NOT NULL DEFAULT '' CHECK(length(document_title)<=180),
 document_text text NOT NULL DEFAULT '' CHECK(length(document_text)<=60000),
 internal_note text NOT NULL DEFAULT '' CHECK(length(internal_note)<=12000)
);
CREATE TABLE public.avofis_intake_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 intake_id uuid NOT NULL REFERENCES public.avofis_intake(id),
 actor_id uuid NOT NULL,
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 action text NOT NULL CHECK(action IN ('RECEIVED','STATUS_EDIT','WORK_CREATED','WORK_EDIT')),
 before_sha256 text CHECK(before_sha256 ~ '^[0-9a-f]{64}$'),
 after_sha256 text NOT NULL CHECK(after_sha256 ~ '^[0-9a-f]{64}$')
);
CREATE INDEX avofis_intake_audit_case_date ON public.avofis_intake_audit(intake_id,occurred_at DESC,id);
ALTER TABLE public.avofis_intake ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avofis_intake FORCE ROW LEVEL SECURITY;
ALTER TABLE public.avofis_intake_work ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avofis_intake_work FORCE ROW LEVEL SECURITY;
ALTER TABLE public.avofis_intake_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avofis_intake_audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.avofis_intake,public.avofis_intake_work,public.avofis_intake_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.avofis_intake,public.avofis_intake_work,public.avofis_intake_audit TO authenticated;
GRANT INSERT(id,owner_id,module_code,country,service_reference,subject,request_text),UPDATE(state,customer_message) ON public.avofis_intake TO authenticated;
GRANT INSERT(intake_id,module_code,country,service_reference,working_subject,working_text,document_title,document_text,internal_note),UPDATE(module_code,country,service_reference,working_subject,working_text,document_title,document_text,internal_note) ON public.avofis_intake_work TO authenticated;
CREATE POLICY intake_customer_read ON public.avofis_intake FOR SELECT TO authenticated USING(owner_id=(SELECT auth.uid()) AND (SELECT avofis_intake_private.verified_customer()));
CREATE POLICY intake_admin_read ON public.avofis_intake FOR SELECT TO authenticated USING((SELECT avofis_intake_private.is_admin()));
CREATE POLICY intake_customer_insert ON public.avofis_intake FOR INSERT TO authenticated WITH CHECK(owner_id=(SELECT auth.uid()) AND (SELECT avofis_intake_private.verified_customer()) AND state='RECEIVED' AND customer_message='' AND revision=1);
CREATE POLICY intake_admin_update ON public.avofis_intake FOR UPDATE TO authenticated USING((SELECT avofis_intake_private.is_admin())) WITH CHECK((SELECT avofis_intake_private.is_admin()));
CREATE POLICY intake_work_admin_read ON public.avofis_intake_work FOR SELECT TO authenticated USING((SELECT avofis_intake_private.is_admin()));
CREATE POLICY intake_work_admin_insert ON public.avofis_intake_work FOR INSERT TO authenticated WITH CHECK((SELECT avofis_intake_private.is_admin()));
CREATE POLICY intake_work_admin_update ON public.avofis_intake_work FOR UPDATE TO authenticated USING((SELECT avofis_intake_private.is_admin())) WITH CHECK((SELECT avofis_intake_private.is_admin()));
CREATE POLICY intake_audit_admin_read ON public.avofis_intake_audit FOR SELECT TO authenticated USING((SELECT avofis_intake_private.is_admin()));
CREATE FUNCTION avofis_intake_private.bump_revision() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
BEGIN
 IF NEW.id<>OLD.id OR NEW.owner_id<>OLD.owner_id OR NEW.module_code<>OLD.module_code OR NEW.country<>OLD.country OR NEW.service_reference<>OLD.service_reference OR NEW.subject<>OLD.subject OR NEW.request_text<>OLD.request_text OR NEW.created_at<>OLD.created_at THEN RAISE EXCEPTION 'original intake is immutable'; END IF;
 NEW.revision:=OLD.revision+1;NEW.updated_at:=clock_timestamp();RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.bump_revision() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER intake_revision BEFORE UPDATE ON public.avofis_intake FOR EACH ROW EXECUTE FUNCTION avofis_intake_private.bump_revision();
CREATE FUNCTION avofis_intake_private.audit_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE oldj jsonb;newj jsonb;aid uuid:=auth.uid();cid uuid;op text;
BEGIN
 IF aid IS NULL OR TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME NOT IN ('avofis_intake','avofis_intake_work') OR TG_OP NOT IN ('INSERT','UPDATE') THEN RAISE EXCEPTION 'invalid intake audit actor'; END IF;
 newj:=to_jsonb(NEW);IF TG_OP='UPDATE' THEN oldj:=to_jsonb(OLD);END IF;
 IF TG_TABLE_NAME='avofis_intake' THEN cid:=NEW.id;op:=CASE WHEN TG_OP='INSERT' THEN 'RECEIVED' ELSE 'STATUS_EDIT' END;
 ELSE cid:=NEW.intake_id;op:=CASE WHEN TG_OP='INSERT' THEN 'WORK_CREATED' ELSE 'WORK_EDIT' END;END IF;
 INSERT INTO public.avofis_intake_audit(intake_id,actor_id,action,before_sha256,after_sha256)
 VALUES(cid,aid,op,CASE WHEN oldj IS NULL THEN NULL ELSE encode(sha256(convert_to(oldj::text,'UTF8')),'hex') END,encode(sha256(convert_to(newj::text,'UTF8')),'hex'));
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.audit_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER intake_audit AFTER INSERT OR UPDATE ON public.avofis_intake FOR EACH ROW EXECUTE FUNCTION avofis_intake_private.audit_event();
CREATE TRIGGER intake_work_audit AFTER INSERT OR UPDATE ON public.avofis_intake_work FOR EACH ROW EXECUTE FUNCTION avofis_intake_private.audit_event();
CREATE FUNCTION public.avofis_save_intake(p_id uuid,p_revision integer,p_state text,p_customer_message text,p_module_code text,p_country text,p_service_reference text,p_subject text,p_working_text text,p_document_title text,p_document_text text,p_internal_note text) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE next_revision integer;
BEGIN
 IF NOT avofis_intake_private.is_admin() THEN RAISE EXCEPTION 'administrator MFA required' USING ERRCODE='42501'; END IF;
 UPDATE public.avofis_intake SET state=p_state,customer_message=p_customer_message WHERE id=p_id AND revision=p_revision RETURNING revision INTO next_revision;
 IF next_revision IS NULL THEN RAISE EXCEPTION 'record changed; reload' USING ERRCODE='40001'; END IF;
 INSERT INTO public.avofis_intake_work(intake_id,module_code,country,service_reference,working_subject,working_text,document_title,document_text,internal_note)
 VALUES(p_id,p_module_code,p_country,p_service_reference,p_subject,p_working_text,p_document_title,p_document_text,p_internal_note)
 ON CONFLICT(intake_id) DO UPDATE SET module_code=EXCLUDED.module_code,country=EXCLUDED.country,service_reference=EXCLUDED.service_reference,working_subject=EXCLUDED.working_subject,working_text=EXCLUDED.working_text,document_title=EXCLUDED.document_title,document_text=EXCLUDED.document_text,internal_note=EXCLUDED.internal_note;
 RETURN next_revision;
END $fn$;
REVOKE ALL ON FUNCTION public.avofis_save_intake(uuid,integer,text,text,text,text,text,text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.avofis_save_intake(uuid,integer,text,text,text,text,text,text,text,text,text,text) TO authenticated;
