create table avofis_intake_private.agency_log (
 intake uuid not null references public.avofis_intake(id) on delete cascade,
 task uuid not null, version integer not null check(version>0), channel text not null,
 stage text not null check(stage in ('ready','sent','waiting','done','cancelled')),
 capacity text not null check(capacity in ('self','agent','lawyer','company')),
 authority text not null check(char_length(trim(authority)) between 3 and 200),
 kind text not null check(char_length(trim(kind)) between 2 and 100),
 draft text not null check(char_length(trim(draft)) between 3 and 60000),
 attachments text not null check(char_length(attachments)<=3000),
 receipt text not null check(char_length(receipt)<=250),
 filed date, followup date, note text not null check(char_length(note)<=3000),
 actor uuid not null, changed timestamptz not null default clock_timestamp(),
 primary key (intake,task,version),
 check(stage not in ('sent','waiting','done') or (filed is not null and length(trim(receipt))>=2)),
 check(stage<>'done' or length(trim(note))>=3)
);
alter table avofis_intake_private.agency_log enable row level security;
revoke all on avofis_intake_private.agency_log from public,anon,authenticated;
create function public.av_agency_read(p_id uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare n text;
begin
 if avofis_intake_private.is_admin() is not true then raise exception 'admin required' using errcode='42501';end if;
 if p_id is null then
 return coalesce((select jsonb_agg(x order by x.followup nulls last,x.changed desc) from (
 select distinct on (intake,task) intake,task,channel,kind,stage,followup,receipt,changed from avofis_intake_private.agency_log order by intake,task,version desc
 ) x where x.stage not in ('cancelled','done')),'[]'::jsonb);
 end if;
 select case_number into n from avofis_intake_private.approved_files where intake_id=p_id;
 return jsonb_build_object('number',n,'items',coalesce((select jsonb_agg(to_jsonb(x) order by x.changed desc) from (
 select distinct on (task) * from avofis_intake_private.agency_log where intake=p_id order by task,version desc
 ) x),'[]'::jsonb),'events',coalesce((select jsonb_agg(jsonb_build_object('task',task,'stage',stage,'version',version,'changed',changed,'note',note) order by changed desc) from avofis_intake_private.agency_log where intake=p_id),'[]'::jsonb));
end $$;
create function public.av_agency_save(p_id uuid,p_revision integer,p_data jsonb) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare t uuid:=coalesce((p_data->>'task')::uuid,gen_random_uuid()); oldrow avofis_intake_private.agency_log%rowtype; r public.avofis_intake%rowtype; s text:=p_data->>'stage'; c text:=p_data->>'channel'; rolekey text:=p_data->>'capacity';
begin
 if avofis_intake_private.is_admin() is not true then raise exception 'admin required' using errcode='42501';end if;
 select * into r from public.avofis_intake where id=p_id for update;
 if not found or r.revision is distinct from p_revision or r.state not in ('PROCESSING','ANSWERED') or not exists(select from avofis_intake_private.approved_files where intake_id=p_id and owner_id=r.owner_id)
 or exists(select from avofis_intake_private.offer_flow where intake_id=p_id and phase='REJECTED')
 then raise exception 'approved active file required'; end if;
 if c not in ('s25','s0','s43','s16','s59','s46','s60','s11','s56','s62','s48','s68','s26','s1','s24','s64','s53','s69','s13','s55','s65','s35','o25','o26','s38','s14','s36','s37','o3','s12','o29','s29','s32','s30','s7','s33','s34','o0','s9','o2','s52','o14','o24','o7','s58','o6','s71','o34','o5','o4','s20','s42','s57','o35','s70','o9','o10','o31','s21','o32','o11','s39','s73','s72','o13','o33','s77','o38') or (p_data->'checked') is distinct from 'true'::jsonb
 or (c in ('s16','s59','o25','s12','o10','o32') and rolekey<>'self')
 or (c in ('s0','o7','o9','s48') and rolekey<>'lawyer')
 or (c in ('s43','s53') and rolekey<>'company')
 then raise exception 'channel or mandate'; end if;
 select * into oldrow from avofis_intake_private.agency_log where intake=p_id and task=t order by version desc limit 1;
 if coalesce(oldrow.version,0) is distinct from (p_data->>'version')::integer or (oldrow.version is null and s<>'ready') or oldrow.stage in ('done','cancelled') or (oldrow.version is not null and (oldrow.channel<>c or oldrow.capacity<>rolekey)) or (oldrow.stage='ready' and s not in ('ready','sent','cancelled')) or (oldrow.stage in ('sent','waiting') and (s='ready' or oldrow.draft<>p_data->>'draft' or oldrow.receipt<>p_data->>'receipt' or oldrow.filed is distinct from nullif(p_data->>'filed','')::date or oldrow.attachments<>p_data->>'attachments' or oldrow.authority<>p_data->>'authority' or oldrow.kind<>p_data->>'kind'))
 then raise exception 'invalid revision';end if;
 if s in ('sent','waiting','done') and (nullif(p_data->>'filed','')::date>current_date or (p_data->'confirmed') is distinct from 'true'::jsonb) then raise exception 'confirmation required';end if;
 insert into avofis_intake_private.agency_log(intake,task,version,channel,stage,capacity,authority,kind,draft,attachments,receipt,filed,followup,note,actor)
 values(p_id,t,coalesce(oldrow.version,0)+1,c,s,rolekey,p_data->>'authority',p_data->>'kind',p_data->>'draft',p_data->>'attachments',p_data->>'receipt',nullif(p_data->>'filed','')::date,nullif(p_data->>'followup','')::date,p_data->>'note',auth.uid());
 return t;
end $$;
revoke all on function public.av_agency_read(uuid),public.av_agency_save(uuid,integer,jsonb) from public,anon;
grant execute on function public.av_agency_read(uuid),public.av_agency_save(uuid,integer,jsonb) to authenticated;
notify pgrst,'reload schema';