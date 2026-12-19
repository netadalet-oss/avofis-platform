alter table public.avofis_intake add column portal_kind text not null default 'll' check(portal_kind in ('ll','employer','professional')),add column listing_id uuid references public.avofis_intake(id);
grant insert(portal_kind,listing_id),select(portal_kind,listing_id) on public.avofis_intake to authenticated;
create table avofis_intake_private.portal_flow(
 id uuid primary key references public.avofis_intake(id) on delete cascade, stage int not null default 0,
 headline text, secret text, expires timestamptz, failures int default 0, locked timestamptz, history jsonb not null default '[]');
create table avofis_intake_private.portal_actions(id uuid, actor uuid, action text, happened timestamptz default now());
revoke all on avofis_intake_private.portal_flow,avofis_intake_private.portal_actions from public,anon,authenticated;
create function public.av_member_ready() returns boolean language sql stable security definer set search_path='' as $$
 select avofis_intake_private.verified_customer() is true and exists(select from auth.users where id=auth.uid() and nullif(encrypted_password,'') is not null)
$$;
create function avofis_intake_private.portal_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
 if new.portal_kind='ll' and new.state<>old.state then
 update avofis_intake_private.portal_flow set history=history||jsonb_build_array(jsonb_build_object('label',case new.state when 'CLOSED' then 'Dosya kapatıldı' when 'ANSWERED' then 'Yanıtlandı' when 'PROCESSING' then 'İşlemde' when 'REVIEW' then 'İncelemede' when 'NEEDS_INFO' then 'Ek bilgi bekleniyor' else 'Alındı' end,'at',now())) where id=new.id and stage=1;
 end if;
 if new.portal_kind<>old.portal_kind or new.listing_id is distinct from old.listing_id then raise exception 'immutable';end if;return new;
 end if;
 if new.portal_kind<>'ll' and (not public.av_member_ready() or new.owner_id is distinct from auth.uid()) then raise exception 'verified membership required';end if;
 if new.listing_id is not null then
 if new.portal_kind<>'professional' then raise exception 'role';end if;
 perform 1 from public.avofis_intake a join avofis_intake_private.portal_flow f on a.id=f.id where a.id=new.listing_id and a.portal_kind='employer' and a.owner_id<>new.owner_id and f.stage=2 and a.state in ('PROCESSING','ANSWERED') for share of f;
 if not found then raise exception 'listing unavailable';end if;
 end if;
 return new;
end $$;
create trigger av_portal_guard before insert or update on public.avofis_intake for each row execute function avofis_intake_private.portal_guard();
create function public.av_flow_admin(p_id uuid,p_op text default 'read',p_stage int default -1,p_title text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.avofis_intake; f avofis_intake_private.portal_flow; code text; label text; stages text[];
begin
 if avofis_intake_private.is_admin() is not true then raise exception 'admin required';end if;
 select * into strict a from public.avofis_intake where id=p_id for update;
 insert into avofis_intake_private.portal_flow(id) values(p_id) on conflict do nothing;
 select * into strict f from avofis_intake_private.portal_flow where id=p_id for update;
 stages=case a.portal_kind when 'employer' then array['Üyelik ve talep onayı','İlan yayını','İş kabulü','Sözleşme onayı','İşe başlama','Teslim onayı','Tamamlama'] when 'professional' then array['Profesyonel onayı','Başvuru kabulü','Sözleşme onayı','İşe başlama','Teslim onayı','Tamamlama'] else array['Başvuru onayı'] end;
 if p_op='advance' then
 if a.state not in ('PROCESSING','ANSWERED') or p_stage is distinct from f.stage or f.stage>=cardinality(stages) then raise exception 'invalid stage';end if;
 label=stages[f.stage+1];
 if a.portal_kind='employer' and f.stage=1 then
 if coalesce(length(trim(p_title)),0) not between 5 and 140 then raise exception 'public title required';end if;
 f.headline=trim(p_title);
 end if;
 f.stage=f.stage+1;
 f.history=f.history||jsonb_build_array(jsonb_build_object('label',label,'at',now()));
 elsif p_op='revoke' and a.portal_kind='ll' then f.secret=null;label='Kod iptali';
 elsif p_op='rotate' and a.portal_kind='ll' and f.stage=1 and a.state in ('PROCESSING','ANSWERED','CLOSED') then label='Kod yenileme';
 elsif p_op is distinct from 'read' then raise exception 'invalid action';end if;
 if p_op in ('advance','rotate') and a.portal_kind='ll' then
 code=lpad((('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint%1000000)::text,6,'0');
 f.secret=extensions.crypt(code,extensions.gen_salt('bf',10));f.expires=now()+interval '90 days';f.failures=0;f.locked=null;
 end if;
 if p_op<>'read' then
 update avofis_intake_private.portal_flow set stage=f.stage,headline=f.headline,history=f.history,secret=f.secret,expires=f.expires,failures=f.failures,locked=f.locked where id=p_id;
 insert into avofis_intake_private.portal_actions(id,actor,action) values(p_id,auth.uid(),label);
 end if;
 return jsonb_build_object('kind',a.portal_kind,'stage',f.stage,'next',stages[f.stage+1],'history',f.history,'code',code,'active',f.secret is not null and f.expires>now(),'parent',(select application_no from public.avofis_registration where source='avofis_intake' and request_id=a.listing_id));
end $$;
create function public.av_ll_track(p_no text,p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare f avofis_intake_private.portal_flow; a public.avofis_intake;
begin
 if p_no is null or p_no!~'^[0-9]{4}/[0-9]{5}$' or p_code is null or p_code!~'^[0-9]{6}$' then return null;end if;
 select i.* into a from public.avofis_intake i join public.avofis_registration r on i.id=r.request_id and r.source='avofis_intake' where r.application_no=p_no and i.portal_kind='ll' ;
 select * into f from avofis_intake_private.portal_flow where id=a.id and stage=1 and secret is not null and expires>now() for update;
 if not found or f.locked>now() then return null;end if;
 if extensions.crypt(p_code,f.secret) is distinct from f.secret then
 update avofis_intake_private.portal_flow set failures=(failures+1)%5,locked=case when failures>=4 then now()+interval '15 minutes' end where id=f.id;return null;
 end if;
 update avofis_intake_private.portal_flow set failures=0,locked=null where id=f.id;
 return jsonb_build_object('state',a.state,'at',a.updated_at,'created',a.created_at,'history',f.history);
end $$;
create function public.av_flow_mine() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('number',public.application_no(a),'kind',a.portal_kind,'history',coalesce(f.history,'[]'::jsonb)) order by a.created_at desc),'[]') from public.avofis_intake a left join avofis_intake_private.portal_flow f on f.id=a.id where a.owner_id=auth.uid() and a.portal_kind<>'ll' and public.av_member_ready()
$$;
create function public.av_public_jobs() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'title',f.headline) order by a.created_at desc),'[]') from public.avofis_intake a join avofis_intake_private.portal_flow f on f.id=a.id where a.portal_kind='employer' and f.stage=2 and a.state in ('PROCESSING','ANSWERED')
$$;
revoke all on function public.av_flow_admin(uuid,text,int,text),public.av_member_ready(),public.av_flow_mine(),public.av_ll_track(text,text),public.av_public_jobs(),avofis_intake_private.portal_guard() from public,anon,authenticated;
grant execute on function public.av_flow_admin(uuid,text,int,text),public.av_member_ready(),public.av_flow_mine() to authenticated;
grant execute on function public.av_ll_track(text,text),public.av_public_jobs() to anon,authenticated;
create or replace function public.aw_member_brief(p_job integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.av_member_ready() is not true then raise exception 'verified membership required' using errcode='42501';end if;
 return (select translations from avofis_intake_private.aw_featured_v1 where id=p_job);
end $$;
notify pgrst,'reload schema';