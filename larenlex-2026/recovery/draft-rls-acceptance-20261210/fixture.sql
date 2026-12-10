-- Only for disposable PostgreSQL CI; never run against live data.
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
INSERT INTO public.ll_services VALUES ('P1/1'),('P1/2');
INSERT INTO public.ll_public_service_inventory VALUES ('P1/1'),('P1/2');
INSERT INTO public.ll_public_form_index VALUES ('synthetic/form.txt'),('synthetic/other.txt'),('synthetic/missing.xlsx');
INSERT INTO public.ll_public_control_index VALUES ('synthetic/control.csv'),('synthetic/other.csv');
INSERT INTO public.ll_public_release_receipts VALUES ('fixture');
INSERT INTO public.ll_form_templates(path,service_id,source_sha256,integrity,source_text,chunks,field_count)
SELECT p,s,encode(extensions.digest(convert_to('Ad: [AD]; son.','UTF8'),'sha256'),'hex'),'BYTE_HASH_MATCH','Ad: [AD]; son.','["Ad: ","; son."]'::jsonb,1 FROM (VALUES ('synthetic/form.txt','P1/1'),('synthetic/other.txt','P1/2')) x(p,s);
INSERT INTO public.ll_form_templates(path,service_id,source_sha256,integrity,field_count) VALUES ('synthetic/missing.xlsx','P1/1',repeat('0',64),'UNRESOLVED',0);
INSERT INTO public.ll_public_form_library(path,service_id,source_sha256,source_text,chunks,fields,release_key)
SELECT path,service_id,source_sha256,source_text,chunks,'[{"id":"a","source":"[AD]","line":1}]','fixture' FROM public.ll_form_templates WHERE integrity='BYTE_HASH_MATCH';
INSERT INTO public.ll_public_control_library(path,service_id,source_sha256,source_text,format,rows,release_key)
SELECT p,s,encode(extensions.digest(convert_to(E'Kontrol\nÖrnek','UTF8'),'sha256'),'hex'),E'Kontrol\nÖrnek','csv','[["Kontrol"],["Örnek"]]'::jsonb,'fixture' FROM (VALUES ('synthetic/control.csv','P1/1'),('synthetic/other.csv','P1/2')) x(p,s);
CREATE SCHEMA test_only;
GRANT USAGE ON SCHEMA test_only TO anon,authenticated;
CREATE FUNCTION test_only.check_true(ok boolean,label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',label; END IF; RAISE NOTICE 'PASS: %',label; END $$;
CREATE FUNCTION test_only.expect_failure(statement text,label text,expected_state text,expected_message text DEFAULT '') RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 BEGIN EXECUTE statement; EXCEPTION WHEN OTHERS THEN
  IF SQLSTATE<>expected_state OR position(expected_message in SQLERRM)=0 THEN RAISE EXCEPTION 'FAIL: % unexpected % %',label,SQLSTATE,SQLERRM; END IF;
  RAISE NOTICE 'PASS: % (SQLSTATE %)',label,SQLSTATE; RETURN;
 END;
 RAISE EXCEPTION 'FAIL: unexpectedly succeeded: %',label;
END $$;
