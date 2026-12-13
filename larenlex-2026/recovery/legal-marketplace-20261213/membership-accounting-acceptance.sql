-- Synthetic membership and fee acceptance. Prior independent marketplace fixture has already run.
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_membership_status()->>'active'='false','free membership by default');
SELECT public.check_true(public.avofis_market_create_job('00000000-0000-4000-8000-000000000070','LEGAL_RESEARCH','Test membership job','Synthetic restricted description',100000,7,'NL',true) IS NULL,'free user cannot publish');
SELECT public.check_true(public.avofis_market_member_jobs()='[]'::jsonb,'free user cannot read details');
SELECT public.check_true(public.avofis_market_membership_accept('DRAFT-2026-12-14','incorrect',true) IS NULL,'wrong terms digest denied');
SELECT public.check_true(public.avofis_market_membership_accept('DRAFT-2026-12-14',public.avofis_market_membership_terms()->>'hash',false) IS NULL,'explicit consent required');
SELECT public.avofis_market_membership_accept('DRAFT-2026-12-14',public.avofis_market_membership_terms()->>'hash',true) AS consent_a \gset
SELECT set_config('fixture.member_a',:'consent_a',false);
SELECT public.check_true(public.avofis_market_membership_status()->>'active'='false','consent is not payment');
SELECT public.expect_denied($q$SELECT avofis_market_private.activate_test_membership('00000000-0000-4000-8000-000000000071')$q$,'member cannot self activate');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.avofis_market_membership_accept('DRAFT-2026-12-14',public.avofis_market_membership_terms()->>'hash',true) AS consent_b \gset
SELECT set_config('fixture.member_b',:'consent_b',false);
RESET ROLE;
INSERT INTO avofis_market_private.membership_payment(id,consent_id,amount_cents,currency,mode,provider_account,provider_event,provider_payment) VALUES
('00000000-0000-4000-8000-000000000071',current_setting('fixture.member_a')::uuid,5000,'EUR','TEST','acct_fixture','member_evt_a','member_pi_a'),
('00000000-0000-4000-8000-000000000072',current_setting('fixture.member_b')::uuid,5000,'EUR','TEST','acct_fixture','member_evt_b','member_pi_b');
SELECT public.check_true(avofis_market_private.activate_test_membership('00000000-0000-4000-8000-000000000071'),'verified synthetic membership A');
SELECT public.check_true(avofis_market_private.activate_test_membership('00000000-0000-4000-8000-000000000072'),'verified synthetic membership B');
SELECT public.check_true(avofis_market_private.activate_test_membership('00000000-0000-4000-8000-000000000071'),'membership replay idempotent');
SELECT public.check_true((SELECT count(*) FROM avofis_market_private.membership_period)=2,'exactly two periods');
SELECT public.check_true((SELECT bool_and(ends_at=starts_at+interval '1 year') FROM avofis_market_private.membership_period),'annual duration');
SELECT public.check_true((SELECT sum(amount_cents) FROM avofis_market_private.journal WHERE source_kind='MEMBERSHIP')=10000,'two annual fee entries only');
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_membership_status()->>'active'='true','paid member active');
SELECT public.check_true(public.avofis_market_create_job('00000000-0000-4000-8000-000000000070','LEGAL_RESEARCH','Test membership job','Synthetic restricted description',100000,7,'NL',true) IS NOT NULL,'paid employer submits listing');
SELECT public.check_true(public.avofis_market_member_jobs()='[]'::jsonb,'listing still moderated');
SELECT public.check_true(public.avofis_market_admin_identity('00000000-0000-4000-8000-000000000070') IS NULL,'member cannot access identities');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_moderate('00000000-0000-4000-8000-000000000070',true),'admin publishes listing');
SELECT public.check_true(public.avofis_market_admin_identity('00000000-0000-4000-8000-000000000070')->>'employer_email'='fixture@example.invalid','authorized admin sees identity');
RESET ROLE;
SET ROLE anon;
SELECT public.check_true(public.avofis_market_public_jobs()->0->>'category'='LEGAL_RESEARCH','guest sees topic');
SELECT public.check_true(NOT (public.avofis_market_public_jobs()->0 ?| ARRAY['id','title','summary','budget_cents','employer','jurisdiction']),'guest sees no detail or identity');
SELECT public.expect_denied($q$SELECT public.avofis_market_member_jobs()$q$,'guest cannot call detail RPC');
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_member_jobs()->0->>'summary'='Synthetic restricted description','paid professional sees moderated details');
SELECT public.check_true(NOT (public.avofis_market_member_jobs()->0 ?| ARRAY['employer','email','phone','iban']),'paid details hide identity');
SELECT public.check_true(public.avofis_market_offer_v2('00000000-0000-4000-8000-000000000070',NULL,0,'Synthetic professional scope',100000,5,true) IS NULL,'commission eligibility required');
SELECT public.avofis_market_list_professional('LEGAL_RESEARCH','Synthetic professional listing') AS listing \gset
SELECT set_config('fixture.prof_listing',:'listing',false);
SELECT public.check_true(public.avofis_market_public_professionals()='[]'::jsonb,'profile hidden before moderation');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_fee_clearance('00000000-0000-4000-8000-000000000003','SYNTHETIC REVIEW ONLY',true),'test commission approval');
SELECT public.check_true(public.avofis_market_moderate_listing(current_setting('fixture.prof_listing')::uuid,true),'profile moderation');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(NOT (public.avofis_market_public_professionals()->0 ?| ARRAY['id','summary','professional','jurisdiction']),'public profile topic only');
SELECT public.avofis_market_offer_v2('00000000-0000-4000-8000-000000000070',NULL,0,'Synthetic professional scope',100000,5,true) AS offer \gset
SELECT set_config('fixture.member_offer',:'offer',false);
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_proposals('00000000-0000-4000-8000-000000000070')='[]'::jsonb,'unreviewed offer hidden');
SELECT public.check_true(public.avofis_market_accept(current_setting('fixture.member_offer')::uuid,1,100000,true) IS NULL,'unreviewed offer cannot be accepted');
SELECT public.check_true(NOT (public.avofis_market_member_professionals()->0 ?| ARRAY['professional','email','phone','iban']),'paid professional listing hides identity');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_review_content('PROPOSAL',current_setting('fixture.member_offer')::uuid),'moderated offer');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(NOT (public.avofis_market_proposals('00000000-0000-4000-8000-000000000070')->0 ?| ARRAY['professional','proposer','email','phone']),'offer exposes no counterpart UID');
SELECT public.avofis_market_accept(current_setting('fixture.member_offer')::uuid,1,100000,true) AS contract \gset
SELECT set_config('fixture.member_contract',:'contract',false);
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_submit(current_setting('fixture.member_contract')::uuid,'00000000-0000-4000-8000-000000000073','Synthetic delivery summary','Synthetic reviewed delivery text') IS NOT NULL,'professional submits delivery');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_contract(current_setting('fixture.member_contract')::uuid)->'delivery'='null'::jsonb,'unreviewed delivery hidden');
SELECT public.check_true(NOT public.avofis_market_review(current_setting('fixture.member_contract')::uuid,'00000000-0000-4000-8000-000000000073',true,'APPROVED'),'review required before approval');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_review_content('DELIVERY','00000000-0000-4000-8000-000000000073'),'delivery review');
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(NOT public.avofis_market_review(current_setting('fixture.member_contract')::uuid,'00000000-0000-4000-8000-000000000073',true,'Unrestricted message'),'no unrestricted direct communication');
SELECT public.check_true(public.avofis_market_review(current_setting('fixture.member_contract')::uuid,'00000000-0000-4000-8000-000000000073',true,'APPROVED'),'employer approves reviewed summary');
RESET ROLE;
INSERT INTO avofis_market_private.test_payment(id,contract_id,delivery_id,amount_cents,currency,provider_event,provider_payment,mode)
VALUES('00000000-0000-4000-8000-000000000074',current_setting('fixture.member_contract')::uuid,'00000000-0000-4000-8000-000000000073',100000,'EUR','split_evt','split_pi','TEST');
INSERT INTO avofis_market_private.split_evidence(id,contract_id,payment_id,gross_cents,fee_cents,net_cents,currency,mode,provider_account,provider_event,provider_payment,fee_reference,professional_reference)
VALUES('00000000-0000-4000-8000-000000000075',current_setting('fixture.member_contract')::uuid,'00000000-0000-4000-8000-000000000074',100000,5000,95000,'EUR','TEST','acct_fixture','split_evt','split_pi','fee_test','pro_test');
SELECT public.check_true(avofis_market_private.test_release('00000000-0000-4000-8000-000000000075'),'verified split release');
SELECT public.check_true(avofis_market_private.test_release('00000000-0000-4000-8000-000000000075'),'split replay idempotent');
SELECT public.check_true((SELECT count(*) FROM avofis_market_private.journal WHERE source_kind='COMMISSION')=1,'one commission entry');
SELECT public.check_true((SELECT sum(amount_cents) FROM avofis_market_private.journal)=15000,'ledger contains platform fees only not principal');
SELECT public.check_true((SELECT fee_cents=5000 AND net_cents=95000 FROM avofis_market_private.split_evidence WHERE id='00000000-0000-4000-8000-000000000075'),'1000 EUR splits into 50 and 950');
UPDATE avofis_market_private.membership_period SET starts_at=clock_timestamp()-interval '2 years',ends_at=clock_timestamp()-interval '1 year' WHERE user_id='00000000-0000-4000-8000-000000000002';
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false,"amr":[{"method":"password"}]}',false);
SELECT public.check_true(public.avofis_market_membership_status()->>'active'='false','expired membership inactive');
SELECT public.check_true(public.avofis_market_member_professionals()='[]'::jsonb,'expired member cannot see detailed listings');
SELECT public.check_true(public.avofis_market_contract(current_setting('fixture.member_contract')::uuid)->>'status'='TEST_RELEASED','existing contract remains accessible after expiry');
SELECT public.expect_denied($q$SELECT * FROM avofis_market_private.journal$q$,'member cannot read platform ledger');
RESET ROLE;
SET ROLE service_role;
SELECT public.expect_denied($q$SELECT avofis_market_private.activate_test_membership('00000000-0000-4000-8000-000000000071')$q$,'provider role not enabled');
RESET ROLE;
