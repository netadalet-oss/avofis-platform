-- Isolated synthetic acceptance; do not execute in production.
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
INSERT INTO public.avofis_intake(id,owner_id,module_code,country,subject,request_text) VALUES('00000000-0000-4000-8000-000000000097','00000000-0000-4000-8000-000000000002','M04','NL','Case lifecycle fixture','Synthetic initial request');
SELECT public.check_true(public.avofis_case_accept('00000000-0000-4000-8000-000000000097',1,1234,true)=false,'cannot accept before form');
SELECT public.check_true(public.avofis_case_list()='[]'::jsonb,'no case before payment');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.avofis_offer_decide('00000000-0000-4000-8000-000000000097',1,true,'Synthetic scope',1234,'["Information"]') AS offer \gset
SELECT set_config('fixture.case_code',(:'offer'::jsonb->>'user_code'),false);
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_offer_form(current_setting('fixture.case_code'),1,'["Synthetic answer"]'),'form ready');
SELECT public.check_true(public.avofis_case_accept('00000000-0000-4000-8000-000000000097',1,1234,false)=false,'explicit consent required');
SELECT public.check_true(public.avofis_case_accept('00000000-0000-4000-8000-000000000097',2,1234,true)=false,'wrong offer version denied');
SELECT public.check_true(public.avofis_case_accept('00000000-0000-4000-8000-000000000097',1,1235,true)=false,'wrong accepted amount denied');
SELECT public.check_true(public.avofis_case_accept('00000000-0000-4000-8000-000000000097',1,1234,true),'correct consent');
SELECT public.expect_denied($q$SELECT avofis_intake_private.case_finalize('00000000-0000-4000-8000-000000000095')$q$,'customer cannot confirm payment');
SELECT public.expect_denied($q$SELECT * FROM avofis_intake_private.case_payment_evidence$q$,'private payment evidence inaccessible');
SELECT public.check_true(public.avofis_case_list()='[]'::jsonb,'accepted but unpaid is not a case');
RESET ROLE;
-- Test-only evidence from isolated postgres administrator; no real provider call.
INSERT INTO avofis_intake_private.case_payment_evidence(id,intake_id,offer_version,snapshot_hash,amount_cents,currency,mode,provider,provider_account,provider_event,provider_payment)
SELECT '00000000-0000-4000-8000-000000000095',intake_id,version,snapshot_hash,amount_cents,'EUR','TEST','stripe','acct_fixture','evt_fixture','pi_fixture' FROM avofis_intake_private.case_consents WHERE intake_id='00000000-0000-4000-8000-000000000097';
INSERT INTO avofis_intake_private.case_payment_evidence(id,intake_id,offer_version,snapshot_hash,amount_cents,currency,mode,provider,provider_account,provider_event,provider_payment)
SELECT '00000000-0000-4000-8000-000000000094',intake_id,version,snapshot_hash,amount_cents+1,'EUR','TEST','stripe','acct_fixture','evt_wrong','pi_wrong' FROM avofis_intake_private.case_consents WHERE intake_id='00000000-0000-4000-8000-000000000097';
INSERT INTO avofis_intake_private.case_payment_evidence(id,intake_id,offer_version,snapshot_hash,amount_cents,currency,mode,provider,provider_account,provider_event,provider_payment)
SELECT '00000000-0000-4000-8000-000000000093',intake_id,version,snapshot_hash,amount_cents,'EUR','LIVE','stripe','acct_fixture','evt_live_fixture','pi_live_fixture' FROM avofis_intake_private.case_consents WHERE intake_id='00000000-0000-4000-8000-000000000097';
DO $$ BEGIN
 BEGIN PERFORM avofis_intake_private.case_finalize('00000000-0000-4000-8000-000000000094');RAISE EXCEPTION 'unexpected success';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'unaccepted or mismatched offer' THEN RAISE;END IF;END;
 BEGIN PERFORM avofis_intake_private.case_finalize('00000000-0000-4000-8000-000000000093');RAISE EXCEPTION 'unexpected success';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'live settlement disabled' THEN RAISE;END IF;END;
END $$;
SELECT public.check_true((SELECT count(*) FROM avofis_intake_private.case_register)=0,'wrong amount and live mode create no case');
SELECT avofis_intake_private.case_finalize('00000000-0000-4000-8000-000000000095') AS n \gset
SELECT set_config('fixture.case_number',:'n',false);
SELECT public.check_true(current_setting('fixture.case_number')~'^TEST-[0-9A-F]{24}$','only test number created');
SELECT public.check_true(avofis_intake_private.case_finalize('00000000-0000-4000-8000-000000000095')=current_setting('fixture.case_number'),'payment replay same case');
SELECT set_config('fixture.case_id',(SELECT id::text FROM avofis_intake_private.case_register WHERE case_number=current_setting('fixture.case_number')),false);
SELECT public.check_true((SELECT count(*) FROM avofis_intake_private.case_register)=1,'one case');
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_case_list()='[]'::jsonb,'foreign case excluded');
SELECT public.check_true(public.avofis_case_detail(current_setting('fixture.case_id')::uuid) IS NULL,'foreign detail denied');
SELECT public.check_true(public.avofis_case_submit(current_setting('fixture.case_id')::uuid,'00000000-0000-4000-8000-000000000090','REQUEST','Wrong owner','Foreign request') IS NULL,'foreign submission denied');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(jsonb_array_length(public.avofis_case_list())=1,'owner sees own case');
SELECT public.check_true(public.avofis_case_detail(current_setting('fixture.case_id')::uuid)->>'number'=current_setting('fixture.case_number'),'result number displayed');
SELECT public.check_true(public.avofis_case_detail(current_setting('fixture.case_id')::uuid)->>'amount_cents'='1234','result payment summary');
SELECT public.check_true(public.avofis_case_submit(current_setting('fixture.case_id')::uuid,'00000000-0000-4000-8000-000000000091','DOCUMENT_TEXT','Synthetic document','Text document content') IS NOT NULL,'owner text document received');
SELECT public.check_true(public.avofis_case_submit(current_setting('fixture.case_id')::uuid,'00000000-0000-4000-8000-000000000091','DOCUMENT_TEXT','Synthetic document','Text document content') IS NOT NULL,'submission retry idempotent');
SELECT public.check_true(public.avofis_case_submit(current_setting('fixture.case_id')::uuid,'00000000-0000-4000-8000-000000000091','DOCUMENT_TEXT','Synthetic document','Changed content') IS NULL,'submission conflict denied');
SELECT public.check_true(public.avofis_case_set_status(current_setting('fixture.case_id')::uuid,'OPEN','PROCESSING','Customer cannot decide')=false,'customer status denied');
SELECT public.check_true(public.avofis_case_submit(current_setting('fixture.case_id')::uuid,'00000000-0000-4000-8000-000000000092','PUBLISHED_DOCUMENT','Fake admin publication','Fake publication') IS NULL,'customer cannot publish as admin');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_case_set_status(current_setting('fixture.case_id')::uuid,'OPEN','PROCESSING','No MFA')=false,'MFA required');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_case_set_status(current_setting('fixture.case_id')::uuid,'OPEN','PROCESSING','Review underway'),'admin processing');
SELECT public.check_true(public.avofis_case_submit(current_setting('fixture.case_id')::uuid,'00000000-0000-4000-8000-000000000092','PUBLISHED_DOCUMENT','Final document','Synthetic result document') IS NOT NULL,'admin publishes result');
SELECT public.check_true(public.avofis_case_set_status(current_setting('fixture.case_id')::uuid,'PROCESSING','ANSWERED','Result ready'),'admin result');
SELECT public.check_true(public.avofis_case_set_status(current_setting('fixture.case_id')::uuid,'ANSWERED','CLOSED','Completed'),'admin closes');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_case_submit(current_setting('fixture.case_id')::uuid,'00000000-0000-4000-8000-000000000090','REQUEST','Closed case','New request after closure') IS NULL,'closed case blocks new requests');
SELECT public.check_true(jsonb_array_length(public.avofis_case_detail(current_setting('fixture.case_id')::uuid)->'submissions')=2,'two immutable submissions');
SELECT public.check_true(jsonb_array_length(public.avofis_case_detail(current_setting('fixture.case_id')::uuid)->'timeline')=6,'chronological six events');
SELECT public.check_true(public.avofis_case_detail(current_setting('fixture.case_id')::uuid)->>'status'='CLOSED','closed file remains visible');
RESET ROLE;
SET ROLE anon;
SELECT public.expect_denied($q$SELECT public.avofis_case_list()$q$,'anonymous case list denied');
RESET ROLE;
SET ROLE service_role;
SELECT public.expect_denied($q$SELECT avofis_intake_private.case_finalize('00000000-0000-4000-8000-000000000095')$q$,'provider role not enabled');
RESET ROLE;
SELECT public.check_true((SELECT count(*) FROM avofis_intake_private.case_register WHERE mode='LIVE')=0,'no production case');
