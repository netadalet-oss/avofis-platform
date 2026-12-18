begin;
create temp table test_offers (like avofis_intake_private.offer_flow including defaults including constraints) on commit drop;
create temp table test_bank (ref text primary key, intake uuid unique, version integer, cents integer, bank_entry text unique) on commit drop;
insert into test_offers(intake_id,owner_id,phase,user_code,amount_cents,offer_version) values(gen_random_uuid(),gen_random_uuid(),'FORM_READY','USR-'||upper(left(replace(gen_random_uuid()::text,'-',''),24)),50,1);
insert into test_bank select 'AV-'||upper(left(replace(gen_random_uuid()::text,'-',''),20)),intake_id,offer_version,amount_cents,null from test_offers;
-- Isolated simulation only. No real bank statement or production authorization.
create function pg_temp.match_entry(r text,amount int,ccy text,entry text,approved boolean) returns boolean language plpgsql as $$
declare target uuid;
begin
 if approved is not true or ccy is distinct from 'EUR' or nullif(trim(entry),'') is null then return false; end if;
 select o.intake_id into target from test_offers o join test_bank b on b.intake=o.intake_id where b.ref=r and b.cents=amount and o.amount_cents=amount and o.offer_version=b.version and o.phase='FORM_READY' and b.bank_entry is null for update;
 if not found or exists(select from test_bank where bank_entry=entry) then return false; end if;
 update test_bank set bank_entry=entry where intake=target;
 update test_offers set phase='TEST_COMPLETE',test_number='TEST-'||upper(left(replace(gen_random_uuid()::text,'-',''),24)),test_receipt=gen_random_uuid() where intake_id=target;
 return true;
end $$;
do $$ declare r text:=(select ref from test_bank); begin
 if pg_temp.match_entry(r,49,'EUR','sample',true) or pg_temp.match_entry(r||'X',50,'EUR','sample',true) or pg_temp.match_entry(r,50,'USD','sample',true) or pg_temp.match_entry(r,50,'EUR','sample',false) then raise exception 'invalid entry accepted';end if;
 if not pg_temp.match_entry(r,50,'EUR','sample',true) or pg_temp.match_entry(r,50,'EUR','sample',true) then raise exception 'confirmation failed';end if;
end $$;
select phase,amount_cents,test_number is not null as numbered from test_offers;
rollback;