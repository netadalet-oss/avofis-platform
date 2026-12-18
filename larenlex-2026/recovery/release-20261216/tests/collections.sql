begin;
-- Apply once per isolated environment. All writes are atomic.
create table avofis_intake_private.collections (
 ref uuid primary key default gen_random_uuid(),
 intake uuid unique not null references public.avofis_intake(id),
 version int not null, cents int not null check(cents>=1),
 issuer uuid not null, method text check(method in ('ideal','iban')),
 receipt text unique, confirmed_by uuid, settled_at timestamptz,
 case_no text unique, created_at timestamptz default now()
);
alter table avofis_intake_private.collections enable row level security;
revoke all on avofis_intake_private.collections from public,anon,authenticated;

create function public.av_collection(p_id uuid,p_version int,p_cents int,p_method text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare f avofis_intake_private.offer_flow; b avofis_intake_private.collections;
begin
 if p_method='approve' then
  if avofis_intake_private.is_admin() is not true then raise exception 'admin required'; end if;
 elsif avofis_intake_private.password_session() is not true or p_method not in ('ideal','iban','status') or p_method is null then raise exception 'denied'; end if;
 select * into f from avofis_intake_private.offer_flow where intake_id=p_id and (p_method='approve' or owner_id=auth.uid()) for update;
 if not found or f.phase<>'FORM_READY' or f.offer_version is distinct from p_version or f.amount_cents is distinct from p_cents then raise exception 'offer changed';end if;
 if p_method='approve' then
  insert into avofis_intake_private.collections(intake,version,cents,issuer) values(p_id,p_version,p_cents,auth.uid()) on conflict(intake) do nothing;
 end if;
 select * into b from avofis_intake_private.collections where intake=p_id for update;
 if not found then return null;end if;
 if b.version<>p_version or b.cents<>p_cents then raise exception 'review needed';end if;
 if p_method in ('ideal','iban') then
  if b.method is not null and b.method<>p_method then raise exception 'method locked';end if;
  update avofis_intake_private.collections set method=p_method where ref=b.ref returning * into b;
 end if;
 return jsonb_build_object('ref',b.ref,'cents',b.cents,'method',b.method,'case_no',b.case_no);
end $$;
revoke all on function public.av_collection from public,anon;
grant execute on function public.av_collection to authenticated;

create function public.av_settle(p_ref uuid,p_method text,p_cents int,p_currency text,p_entry text)
returns text language plpgsql security definer set search_path='' as $$
declare b avofis_intake_private.collections; f avofis_intake_private.offer_flow; n text;
begin
 if p_method='iban' then
  if avofis_intake_private.is_admin() is not true then raise exception 'admin required';end if;
 elsif p_method is distinct from 'ideal' or auth.role() is distinct from 'service_role' then raise exception 'denied';end if;
 if p_currency is distinct from 'eur' or p_entry is null or p_entry !~ '^[A-Za-z0-9_./:-]{4,160}$' then raise exception 'invalid receipt';end if;
 select * into f from avofis_intake_private.offer_flow where intake_id=(select intake from avofis_intake_private.collections where ref=p_ref) for update;
 select * into strict b from avofis_intake_private.collections where ref=p_ref for update;
 if b.cents is distinct from p_cents or b.method is distinct from p_method then raise exception 'mismatch';end if;
 if b.receipt is not null then
  if b.receipt=p_method||':'||p_entry then return b.case_no;end if;
  raise exception 'duplicate';
 end if;
 if f.phase is distinct from 'FORM_READY' or f.offer_version is distinct from b.version or f.amount_cents is distinct from b.cents then raise exception 'review needed';end if;
 n:='AV-'||upper(left(replace(gen_random_uuid()::text,'-',''),24));
 insert into avofis_intake_private.approved_files(intake_id,owner_id,case_number,claimed_at,subject,customer_message,issued_by)
 select b.intake,f.owner_id,n,now(),subject,'Dosyanız açıldı.',b.issuer from public.avofis_intake where id=b.intake and owner_id=f.owner_id;
 if not found then raise exception 'owner mismatch';end if;
 update avofis_intake_private.collections set receipt=p_method||':'||p_entry,confirmed_by=auth.uid(),case_no=n,settled_at=now() where ref=b.ref;
 insert into avofis_intake_private.offer_messages(intake_id,sender,actor,kind,body) values(b.intake,'ADMIN',b.issuer,'REPLY','Dosyanız açıldı. Dosya numarası '||n);
 perform avofis_intake_private.offer_notice(b.intake,'REPLY','case-'||n,'AVOfis — Dosyanız açıldı','Dosyanızı hesabınızdan inceleyebilirsiniz. https://avofis.com/dosyalarim');
 return n;
end $$;
revoke all on function public.av_settle from public,anon;
grant execute on function public.av_settle to authenticated,service_role;
create function public.av_collection_review(p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if avofis_intake_private.is_admin() is not true then raise exception 'admin required';end if;
 return (select jsonb_build_object('id',f.intake_id,'version',f.offer_version,'cents',f.amount_cents,'ref',b.ref,'method',b.method,'number',b.case_no)
 from avofis_intake_private.offer_flow f left join avofis_intake_private.collections b on b.intake=f.intake_id
 where (f.intake_id=p_key or b.ref=p_key) and f.phase='FORM_READY');
end $$;
revoke all on function public.av_collection_review from public,anon;
grant execute on function public.av_collection_review to authenticated;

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
perform public.av_collection(i,1,50,'ideal');
begin perform public.av_settle(ref,'ideal',50,'eur','sample');raise exception 'unauthorized settlement';exception when others then if sqlerrm not in ('admin required','denied') then raise;end if;end;
perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
if 'ideal'='iban' and (public.av_collection_review(ref)->>'method') is distinct from 'iban' then raise exception 'review failed';end if;
begin perform public.av_settle(ref,'ideal',49,'eur','sample');raise exception 'wrong amount accepted';exception when others then if sqlerrm<>'mismatch' then raise;end if;end;
n:=public.av_settle(ref,'ideal',50,'eur','sample');
if n is null or n is distinct from public.av_settle(ref,'ideal',50,'eur','sample') then raise exception 'retry failed';end if;
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
if not exists(select from public.avofis_my_approved_files() where case_number=n) then raise exception 'not visible';end if;
end $$;
select 'both passed' as result; rollback;