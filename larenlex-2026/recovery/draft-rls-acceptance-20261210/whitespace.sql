\set ON_ERROR_STOP on
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","email":"a@example.invalid","is_anonymous":false}',false);
SELECT source_sha256 AS sha FROM public.ll_public_form_library WHERE path='synthetic/form.txt' \gset
SELECT test_only.check_true((SELECT rendered_text='Ad: [AD]; son.' FROM public.ll_save_released_form_revision(NULL,0,'synthetic/form.txt','P1/1',:'sha',jsonb_build_object('a',U&'\0009\000A\00A0\FEFF'),'{}')),'ECMAScript trim blank whitespace preserved as source');
SELECT test_only.check_true((SELECT rendered_text=E'Ad: \tİçerik\n; son.' FROM public.ll_save_released_form_revision(NULL,0,'synthetic/form.txt','P1/1',:'sha',jsonb_build_object('a',E'\tİçerik\n'),'{}')),'nonblank original input whitespace retained');
RESET ROLE;
