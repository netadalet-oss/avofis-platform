create table avofis_intake_private.visitor_threads(
 id uuid primary key default gen_random_uuid(), ticket bytea unique not null, kind text not null, contact text not null, created timestamptz default now());
create table avofis_intake_private.visitor_messages(
 id uuid primary key, thread uuid not null references avofis_intake_private.visitor_threads, staff boolean not null, body text not null, sent timestamptz default clock_timestamp(), source bytea, mailed boolean default false, tries int default 0, retry timestamptz default now());
create index visitor_time on avofis_intake_private.visitor_messages(thread,sent);
create index visitor_source on avofis_intake_private.visitor_messages(source,sent);
alter table avofis_intake_private.visitor_threads enable row level security;
alter table avofis_intake_private.visitor_messages enable row level security;
revoke all on avofis_intake_private.visitor_threads,avofis_intake_private.visitor_messages from public,anon,authenticated;
create function public.av_visitor(p_key text,p_kind text default 'chat',p_contact text default '',p_text text default null,p_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare tid uuid; k bytea; ip bytea;
begin
 if coalesce(p_key,'') !~ '^[a-f0-9]{64}$' then raise exception 'invalid';end if;
 k:=extensions.digest(p_key,'sha256');
 if p_text is not null then
 if p_id is null or length(trim(p_text)) not between 1 and 2000 or coalesce(p_kind,'') not in ('chat','message') or length(coalesce(p_contact,''))>150 or (p_kind='message' and length(trim(coalesce(p_contact,'')))<3) then raise exception 'invalid';end if;
 ip:=extensions.digest(coalesce(current_setting('request.headers',true)::jsonb->>'cf-connecting-ip',split_part(current_setting('request.headers',true)::jsonb->>'x-forwarded-for',',',1),'unknown'),'sha256');
 perform pg_advisory_xact_lock(183735,9875);
 if (select count(*) from avofis_intake_private.visitor_messages where source=ip and sent>now()-interval '5 minutes')>=25 or (select count(*) from avofis_intake_private.visitor_messages where not staff and sent>now()-interval '1 minute')>=100 then raise exception 'limit';end if;
 insert into avofis_intake_private.visitor_threads(ticket,kind,contact) values(k,p_kind,trim(coalesce(p_contact,''))) on conflict do nothing;
 end if;
 select id into tid from avofis_intake_private.visitor_threads where ticket=k and created>now()-interval '30 days';
 if tid is null then if p_text is not null then raise exception 'expired';end if;return '[]';end if;
 if p_text is not null then
 insert into avofis_intake_private.visitor_messages(id,thread,staff,body,source) values(p_id,tid,false,trim(p_text),ip) on conflict do nothing;
 if not exists(select from avofis_intake_private.visitor_messages where id=p_id and thread=tid and body=trim(p_text)) then raise exception 'duplicate';end if;
 end if;
 return (select coalesce(jsonb_agg(x order by sent),'[]') from (select staff,body,sent from avofis_intake_private.visitor_messages where thread=tid order by sent desc limit 100)x);
end $$;
create function public.av_inbox(p_thread uuid default null,p_text text default null,p_offset int default 0) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if avofis_intake_private.is_admin() is not true then raise exception 'admin';end if;
 if p_thread is null then
 return (select coalesce(jsonb_agg(x order by sent desc),'[]') from (select t.id,t.kind,t.contact,m.* from avofis_intake_private.visitor_threads t cross join lateral (select body,sent,staff from avofis_intake_private.visitor_messages where thread=t.id order by sent desc limit 1)m order by m.sent desc limit 30 offset p_offset)x);
 end if;
 if p_text is not null then
 if length(trim(p_text)) not between 1 and 2000 then raise exception 'invalid';end if;
 insert into avofis_intake_private.visitor_messages(id,thread,staff,body) values(gen_random_uuid(),p_thread,true,trim(p_text));
 end if;
 return (select coalesce(jsonb_agg(x order by sent),'[]') from (select body,sent,staff,mailed,tries from avofis_intake_private.visitor_messages where thread=p_thread order by sent desc limit 200)x);
end $$;
create function public.av_mail_visitor(p_done uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare recipient text; item uuid;
begin
 if p_done is not null then update avofis_intake_private.visitor_messages set mailed=true where id=p_done;return null;end if;
 select u.email into recipient from auth.users u join public.profiles p on p.id=u.id where p.role in ('admin','super_admin') and u.email_confirmed_at is not null and u.deleted_at is null order by p.role desc,u.created_at limit 1;
 if recipient is null then return null;end if;
 select id into item from avofis_intake_private.visitor_messages where not staff and not mailed and retry<=now() and tries<10 order by sent limit 1 for update skip locked;
 if item is null then return null;end if;
 update avofis_intake_private.visitor_messages set retry=now()+make_interval(mins=>least(60,2^tries::int)::int),tries=tries+1 where id=item;
 return (select jsonb_build_object('id',m.id,'email',recipient,'kind',t.kind,'contact',t.contact,'body',m.body) from avofis_intake_private.visitor_messages m join avofis_intake_private.visitor_threads t on t.id=m.thread where m.id=item);
end $$;
revoke all on function public.av_visitor,public.av_inbox,public.av_mail_visitor from public,anon,authenticated;
grant execute on function public.av_visitor to anon,authenticated;
grant execute on function public.av_inbox to authenticated;
grant execute on function public.av_mail_visitor to service_role;
create function avofis_intake_private.visitor_dispatch(probe boolean default false) returns bigint language plpgsql security definer set search_path='' as $$
begin
 if not probe and not exists(select from avofis_intake_private.visitor_messages where not staff and not mailed and retry<=now() and tries<10) then return 0;end if;
 return net.http_post(url:='https://akigckpsktdxudumiwvm.supabase.co/functions/v1/visitor-notice',headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='avofis_notice_scheduler_jwt'),'x-avofis-notice-secret',(select decrypted_secret from vault.decrypted_secrets where name='avofis_notice_cron_secret')),body:=jsonb_build_object('probe',probe),timeout_milliseconds:=30000);
end $$;
revoke all on function avofis_intake_private.visitor_dispatch from public,anon,authenticated;
select cron.schedule('avofis-visitor-notices','* * * * *','select avofis_intake_private.visitor_dispatch()');
notify pgrst,'reload schema';