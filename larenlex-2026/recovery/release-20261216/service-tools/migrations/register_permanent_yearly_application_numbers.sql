create table public.avofis_registration (
 source text not null, request_id uuid not null,
 application_no text primary key check(application_no ~ '^[0-9]{4}/[0-9]{5}$' and right(application_no,5)<>'00000'),
 registered_at timestamptz not null default clock_timestamp(),
 unique(source,request_id)
);
alter table public.avofis_registration enable row level security;
revoke all on public.avofis_registration from public,anon,authenticated,service_role;
grant select on public.avofis_registration to authenticated;
create policy registration_read on public.avofis_registration for select to authenticated using (
 (source='avofis_intake' and exists(select 1 from public.avofis_intake i where i.id=request_id))
 or (source='applications' and exists(select 1 from public.applications j where j.id=request_id))
);
create table avofis_intake_private.yearly_numbers(yr integer primary key,last_no integer not null check(last_no between 1 and 99999));
revoke all on avofis_intake_private.yearly_numbers from public,anon,authenticated,service_role;
create function avofis_intake_private.register_number(src text, rid uuid, ts timestamptz) returns void language plpgsql set search_path='' as $$
declare y integer:=extract(year from ts at time zone 'Europe/Amsterdam'); n integer;
begin
 insert into avofis_intake_private.yearly_numbers as c values(y,1)
 on conflict (yr) do update set last_no=c.last_no+1 where c.last_no<99999 returning last_no into n;
 if n is null then raise exception 'Annual application number capacity reached' using errcode='54000';end if;
 insert into public.avofis_registration(source,request_id,application_no) values(src,rid,y::text||'/'||lpad(n::text,5,'0'));
end $$;
revoke all on function avofis_intake_private.register_number(text,uuid,timestamptz) from public,anon,authenticated,service_role;
create function avofis_intake_private.register_new() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then perform avofis_intake_private.register_number(tg_table_name,new.id,clock_timestamp());
 elsif new.id is distinct from old.id then raise exception 'Application identity is immutable';end if;
 return new;
end $$;
revoke all on function avofis_intake_private.register_new() from public,anon,authenticated,service_role;
create trigger av_register after insert or update of id on public.avofis_intake for each row execute function avofis_intake_private.register_new();
create trigger av_register after insert or update of id on avofis_guest_private.requests for each row execute function avofis_intake_private.register_new();
create trigger av_register after insert or update of id on public.applications for each row execute function avofis_intake_private.register_new();
do $$ declare r record;begin
 for r in select id,created_at,'avofis_intake' as src from public.avofis_intake union all select id,created_at,'requests' from avofis_guest_private.requests union all select id,created_at,'applications' from public.applications order by created_at,id,src loop
 perform avofis_intake_private.register_number(r.src,r.id,r.created_at);
 end loop;
end $$;
create function public.application_no(public.avofis_intake) returns text language sql stable security invoker set search_path='' as $$
 select application_no from public.avofis_registration where source='avofis_intake' and request_id=$1.id
$$;
revoke all on function public.application_no(public.avofis_intake) from public,anon;
grant execute on function public.application_no(public.avofis_intake) to authenticated;
notify pgrst,'reload schema';