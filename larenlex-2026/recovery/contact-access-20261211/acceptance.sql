-- Run after original intake acceptance and fixture phone verification.
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false}',false);
SELECT public.check_true(avofis_intake_private.verified_customer(),'phone verified customer allowed');
SELECT public.check_true((SELECT count(*) FROM public.avofis_intake)=1,'phone customer own records only');
SELECT public.expect_denied($q$SELECT public.avofis_issue_approved_file('00000000-0000-4000-8000-000000000012',2,false)$q$,'customer cannot issue code');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false}',false);
SELECT public.avofis_save_intake('00000000-0000-4000-8000-000000000012',2,'ANSWERED','Approved response','M04','NL','','title','text','Released document','Released contents','PRIVATE NOTE');
SELECT public.avofis_issue_approved_file('00000000-0000-4000-8000-000000000012',3,true) AS issued \gset
SELECT set_config('fixture.case',(:'issued'::jsonb->>'case_number'),false),set_config('fixture.code',(:'issued'::jsonb->>'code'),false);
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false}',false);
SELECT public.check_true(NOT public.avofis_claim_approved_file(current_setting('fixture.case'),current_setting('fixture.code')),'other verified customer cannot claim even with code');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false}',false);
SELECT public.check_true((SELECT count(*) FROM public.avofis_my_approved_files())=0,'release invisible before claim');
SELECT public.check_true(public.avofis_claim_approved_file(current_setting('fixture.case'),current_setting('fixture.code')),'owner claims approved file');
SELECT public.check_true(NOT public.avofis_claim_approved_file(current_setting('fixture.case'),current_setting('fixture.code')),'single use code');
SELECT public.check_true((SELECT count(*)=1 AND min(document_text)='Released contents' AND min(customer_message)='Approved response' FROM public.avofis_my_approved_files()),'only released contents');
SELECT public.expect_denied('SELECT * FROM avofis_intake_private.approved_files','hash table private');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","aal":"aal1","is_anonymous":false}',false);
SELECT public.check_true(NOT avofis_intake_private.verified_customer(),'unverified account denied');
RESET ROLE;
