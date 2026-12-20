create table avofis_intake_private.visitor_devices(
 id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users on delete cascade, subscription jsonb not null, unique(owner,subscription), notified timestamptz not null default now());
alter table avofis_intake_private.visitor_devices enable row level security;
revoke all on avofis_intake_private.visitor_devices from public,anon,authenticated;
create function public.av_device(p_sub jsonb default null,p_remove boolean default false) returns text language plpgsql security definer set search_path='' as $$
begin
 if avofis_intake_private.is_admin() is not true then raise exception 'admin';end if;
 if p_sub is not null then
 if p_remove then delete from avofis_intake_private.visitor_devices where owner=auth.uid() and subscription->>'endpoint'=p_sub->>'endpoint';
 else
 if length(p_sub::text)>2600 or coalesce(p_sub->>'endpoint','') !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[a-zA-Z0-9_/:.=?&%-]+$' or coalesce(length(p_sub#>>'{keys,p256dh}'),0)<>87 or coalesce(length(p_sub#>>'{keys,auth}'),0)<>22 then raise exception 'device';end if;
 insert into avofis_intake_private.visitor_devices(owner,subscription) values(auth.uid(),p_sub) on conflict do nothing;
 end if;end if;
 return (select decrypted_secret::jsonb->>'publicKey' from vault.decrypted_secrets where name='av_visitor_vapid');
end $$;
revoke all on function public.av_device from public,anon;
grant execute on function public.av_device to authenticated;
notify pgrst,'reload schema';
create function public.av_device_delivery(p_init jsonb default null,p_id uuid default null,p_ack timestamptz default null,p_drop boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_id is not null then
 if p_drop then delete from avofis_intake_private.visitor_devices where id=p_id;
 else update avofis_intake_private.visitor_devices set notified=greatest(notified,p_ack) where id=p_id;
 end if;return '{}'::jsonb;end if;
 if p_init is not null then
 perform pg_advisory_xact_lock(8754321);
 if not exists(select from vault.secrets where name='av_visitor_vapid') then perform vault.create_secret(p_init::text,'av_visitor_vapid');end if;
 end if;
 return jsonb_build_object('keys',(select decrypted_secret::jsonb from vault.decrypted_secrets where name='av_visitor_vapid'),'batch',(select coalesce(jsonb_agg(x),'[]'::jsonb) from (select d.id,d.subscription,m.thread,m.sent from avofis_intake_private.visitor_devices d join public.profiles p on d.owner=p.id cross join lateral (select thread,sent from avofis_intake_private.visitor_messages where not staff and sent>d.notified order by sent desc limit 1)m where p.role in ('admin','super_admin') limit 50)x));
end $$;
revoke all on function public.av_device_delivery from public,anon,authenticated;
grant execute on function public.av_device_delivery to service_role;
create function avofis_intake_private.trigger_visitor_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from avofis_intake_private.visitor_devices) then perform avofis_intake_private.visitor_dispatch();end if;
 return new;
exception when others then return new;
end $$;
revoke all on function avofis_intake_private.trigger_visitor_notice from public,anon,authenticated;
create trigger av_visitor_notify after insert on avofis_intake_private.visitor_messages for each row when(not new.staff) execute function avofis_intake_private.trigger_visitor_notice();
notify pgrst,'reload schema';