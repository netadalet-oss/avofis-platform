\set ON_ERROR_STOP on
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","email":"a@example.invalid","is_anonymous":false}',false);
SELECT source_sha256 AS sha FROM public.ll_public_form_library WHERE path='synthetic/form.txt' \gset
SELECT draft_id AS a_draft,version AS a_version,rendered_text AS a_text FROM public.ll_save_released_form_revision(NULL,0,'synthetic/form.txt','P1/1',:'sha','{"a":"Çağrı ŞİMŞEK"}','{"synthetic/control.csv":{"1":"OBSERVED"}}') \gset
SELECT test_only.check_true(:'a_version'::int=1 AND :'a_text'='Ad: Çağrı ŞİMŞEK; son.','A create and Turkish rendering');
SELECT test_only.check_true((SELECT count(*)=1 FROM public.ll_form_drafts WHERE id=:'a_draft'::uuid),'A owner list');
SELECT test_only.check_true((SELECT control_states->'synthetic/control.csv'->>'1'='OBSERVED' AND rendered_sha256=encode(extensions.digest(convert_to(rendered_text,'UTF8'),'sha256'),'hex') FROM public.ll_form_revisions WHERE draft_id=:'a_draft'::uuid AND version=1),'A controls and SHA');
SELECT test_only.check_true((SELECT version=2 AND rendered_text='Ad: İkinci; son.' FROM public.ll_save_released_form_revision(:'a_draft',1,'synthetic/form.txt','P1/1',:'sha','{"a":"İkinci"}','{}')),'A revision 2');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(%L,1,%L,%L,%L,%L,%L)',:'a_draft','synthetic/form.txt','P1/1',:'sha','{}','{}'),'stale revision rejected','P0001','revision conflict');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(%L,2,%L,%L,%L,%L,%L)',:'a_draft','synthetic/other.txt','P1/2',:'sha','{}','{}'),'source swap rejected','P0001','source binding mismatch');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(NULL,0,%L,%L,%L,%L,%L)','synthetic/missing.xlsx','P1/1',repeat('0',64),'{}','{}'),'unresolved original rejected','P0001','released source required');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(%L,2,%L,%L,%L,%L,%L)',:'a_draft','synthetic/form.txt','P1/1',:'sha','{"unknown":"x"}','{}'),'unknown field rejected','P0001','invalid field');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(%L,2,%L,%L,%L,%L,%L)',:'a_draft','synthetic/form.txt','P1/1',:'sha','{}','{"synthetic/other.csv":{"1":"OBSERVED"}}'),'cross-service control rejected','P0002');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(%L,2,%L,%L,%L,%L,%L)',:'a_draft','synthetic/form.txt','P1/1',:'sha','{}','{"synthetic/control.csv":{"99":"OBSERVED"}}'),'invalid row rejected','P0001','invalid control row');
SELECT test_only.expect_failure(format('UPDATE public.ll_form_revisions SET field_values=%L WHERE draft_id=%L','{}',:'a_draft'),'revision update denied','42501');
SELECT test_only.expect_failure(format('DELETE FROM public.ll_form_revisions WHERE draft_id=%L',:'a_draft'),'revision delete denied','42501');
SELECT test_only.expect_failure(format('INSERT INTO public.ll_form_revisions(draft_id,owner_id,version,field_values,control_states,rendered_text) VALUES(%L,%L,3,%L,%L,%L)',:'a_draft','00000000-0000-4000-8000-000000000001','{}','{}','forged'),'client-rendered content write denied','42501');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","email":"b@example.invalid","is_anonymous":false}',false);
SELECT test_only.check_true((SELECT count(*)=0 FROM public.ll_form_drafts WHERE id=:'a_draft'::uuid),'B cannot read A draft');
SELECT test_only.check_true((SELECT count(*)=0 FROM public.ll_form_revisions WHERE draft_id=:'a_draft'::uuid),'B cannot read A revisions');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(%L,2,%L,%L,%L,%L,%L)',:'a_draft','synthetic/form.txt','P1/1',:'sha','{}','{}'),'B cannot save A draft','P0002');
SELECT test_only.expect_failure(format('INSERT INTO public.ll_form_drafts(id,owner_id,template_path,service_id,source_sha256) VALUES(gen_random_uuid(),%L,%L,%L,%L)','00000000-0000-4000-8000-000000000001','synthetic/form.txt','P1/1',:'sha'),'B cannot forge owner','42501');
SELECT draft_id AS b_draft FROM public.ll_save_released_form_revision(NULL,0,'synthetic/form.txt','P1/1',:'sha','{"a":"B"}','{}') \gset
SELECT test_only.check_true((SELECT count(*)=1 FROM public.ll_form_drafts),'B sees only own draft');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","email":"a@example.invalid","is_anonymous":false}',false);
SELECT test_only.check_true((SELECT count(*)=0 FROM public.ll_form_drafts WHERE id=:'b_draft'::uuid),'A cannot read B draft');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","email":"a@example.invalid","is_anonymous":true}',false);
SELECT test_only.check_true((SELECT count(*)=0 FROM public.ll_form_drafts),'anonymous authenticated claim cannot list');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(NULL,0,%L,%L,%L,%L,%L)','synthetic/form.txt','P1/1',:'sha','{}','{}'),'anonymous authenticated claim cannot save','P0001','authenticated account required');
RESET ROLE;
SET ROLE anon;
SELECT set_config('request.jwt.claims','{}',false);
SELECT test_only.expect_failure('SELECT * FROM public.ll_form_drafts','anon cannot read drafts','42501');
SELECT test_only.expect_failure(format('SELECT * FROM public.ll_save_released_form_revision(NULL,0,%L,%L,%L,%L,%L)','synthetic/form.txt','P1/1',:'sha','{}','{}'),'anon cannot call save RPC','42501');
RESET ROLE;
SELECT test_only.check_true((SELECT count(*)=2 FROM public.ll_form_drafts),'two synthetic drafts only');
SELECT test_only.check_true((SELECT count(*)=3 FROM public.ll_form_revisions),'three synthetic revisions only');
