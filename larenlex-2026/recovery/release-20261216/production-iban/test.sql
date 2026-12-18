begin;
do $$
declare ref uuid; n text; u uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); i uuid:=gen_random_uuid(); c text:='USR-'||upper(left(replace(gen_random_uuid()::text,'-',''),24));
begin
insert into auth.users(id,email,email_confirmed_at,is_anonymous) select x,x::text||'@example.invalid',now(),false from unnest(array[u,a]) x;
insert into public.profiles(id,role) values(a,'admin');
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated','amr',jsonb_build_array(jsonb_build_object('method','password')))::text,true);
insert into public.avofis_intake(id,owner_id,module_code,country,subject,request_text) values(i,u,'M04','TR','Synthetic','Synthetic rollback only');
update avofis_intake_private.offer_flow set phase='FORM_READY',offer_version=1,user_code=c,amount_cents=50 where intake_id=i;

begin perform public.av_collection(i,1,50,'approve');raise exception 'unauthorized approval';exception when others then if sqlerrm<>'admin required' then raise;end if;end;
perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal2')::text,true);
ref:=(public.av_collection(i,1,50,'approve')->>'ref')::uuid;
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated','amr',jsonb_build_array(jsonb_build_object('method','password')))::text,true);
perform public.av_collection(i,1,50,'iban');
begin perform public.av_settle(ref,'iban',50,'eur','sample');raise exception 'unauthorized settlement';exception when others then if sqlerrm not in ('admin required','denied') then raise;end if;end;
perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal2')::text,true);
if 'iban'='iban' and (public.av_collection_review(ref)->>'method') is distinct from 'iban' then raise exception 'review failed';end if;
begin perform public.av_settle(ref,'iban',49,'eur','sample');raise exception 'wrong amount accepted';exception when others then if sqlerrm<>'mismatch' then raise;end if;end;
n:=public.av_settle(ref,'iban',50,'eur','sample');
if n is null or n is distinct from public.av_settle(ref,'iban',50,'eur','sample') then raise exception 'retry failed';end if;
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
if not exists(select from public.avofis_my_approved_files() where case_number=n) then raise exception 'not visible';end if;
end $$;
rollback;