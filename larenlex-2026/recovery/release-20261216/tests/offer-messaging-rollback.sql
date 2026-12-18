-- Run as one transaction in a disposable Supabase test database only. Never commit the fixture.
begin;
do $$
declare u uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); i uuid:=gen_random_uuid(); c text:='USR-'||upper(left(replace(gen_random_uuid()::text,'-',''),24));
begin
insert into auth.users(id,email,email_confirmed_at,is_anonymous) select x,x::text||'@example.invalid',now(),false from unnest(array[u,a]) x;
insert into public.profiles(id,role) values(a,'admin');
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated','amr',jsonb_build_array(jsonb_build_object('method','password')))::text,true);
insert into public.avofis_intake(id,owner_id,module_code,country,subject,request_text) values(i,u,'M04','TR','Synthetic','Synthetic rollback only');
update avofis_intake_private.offer_flow set phase='OFFERED',user_code=c,amount_cents=100 where intake_id=i;
if public.avofis_offer_message('USR-'||repeat('0',24),'Wrong code') is not false then raise exception 'invalid code accepted';end if;
if public.avofis_offer_message(c,'Test message') is not true then raise exception 'message failed';end if;
perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal2')::text,true);
if public.avofis_offer_message(c,'Other account') is not false then raise exception 'cross-account message accepted';end if;
if public.avofis_offer_admin_reply(i,'Test response') is not true then raise exception 'reply failed';end if;
if (select count(*) from avofis_intake_private.offer_messages where intake_id=i and body in ('Test message','Test response'))<>2 then raise exception 'storage failed';end if;
if not exists(select from avofis_intake_private.offer_notices where intake_id=i and event='REPLY') then raise exception 'notice failed';end if;
end $$;
select 'test_pass' as result;
rollback;