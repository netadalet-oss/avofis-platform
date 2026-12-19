create table public.avofis_member_revisions(
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 draft_id uuid not null,version int not null check(version>0), service_id text not null check(length(service_id) between 1 and 100),
 template_path text not null check(length(template_path) between 1 and 1024),source_sha256 text not null check(length(source_sha256)=64),
 field_values jsonb not null check(jsonb_typeof(field_values)='object'),control_states jsonb not null check(jsonb_typeof(control_states)='object'),
 rendered_text text not null check(octet_length(rendered_text)<=4000000),rendered_sha256 text not null check(length(rendered_sha256)=64),
 created_at timestamptz not null default clock_timestamp(), primary key(owner_id,draft_id,version));
alter table public.avofis_member_revisions enable row level security;
revoke all on public.avofis_member_revisions from public,anon,authenticated;
grant select,insert(draft_id,version,service_id,template_path,source_sha256,field_values,control_states,rendered_text,rendered_sha256) on public.avofis_member_revisions to authenticated;
create policy revision_owner on public.avofis_member_revisions for select to authenticated using (owner_id=(select auth.uid()));
create policy revision_add on public.avofis_member_revisions for insert to authenticated with check(owner_id=(select auth.uid()) and coalesce((auth.jwt()->>'is_anonymous')::boolean,true)=false);
notify pgrst,'reload schema';