-- Isolated fixture only.
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false}',false);
SELECT public.check_true(NOT public.avofis_phone_notice_preference('sms'),'new SMS preference denied');
SELECT public.check_true(public.avofis_phone_notice_preference('whatsapp'),'verified customer can choose WhatsApp');
RESET ROLE;
SET ROLE service_role;
SELECT public.check_true((SELECT count(*) FROM public.avofis_offer_phone_notice_lease(gen_random_uuid(),'sms'))=0,'SMS worker lease denied');
RESET ROLE;
