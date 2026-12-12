-- Private owner-only dispatch. Nothing leaves the database until all Vault gates are set.
CREATE OR REPLACE FUNCTION avofis_intake_private.dispatch_notice_queue() RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE gate text; jwt text; ch text; endpoint text; enabled boolean; queued integer:=0;
BEGIN
 IF NOT pg_try_advisory_xact_lock(722692126,20261212) THEN RETURN 0; END IF;
 -- pg_net stores request headers in a queue. Never send a secret unless effective customer privileges are denied.
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated']) AS r(role_name)
    WHERE has_schema_privilege(r.role_name,'net','USAGE') OR
          has_table_privilege(r.role_name,'net.http_request_queue','SELECT') OR
          has_table_privilege(r.role_name,'net.http_request_queue','INSERT') OR
          has_table_privilege(r.role_name,'net._http_response','SELECT') OR
          has_function_privilege(r.role_name,'net.http_post(text,jsonb,jsonb,jsonb,integer)','EXECUTE'))
 THEN RETURN 0; END IF;
 SELECT CASE WHEN count(*)=1 THEN min(decrypted_secret) END INTO gate FROM vault.decrypted_secrets WHERE name='avofis_notice_cron_secret';
 SELECT CASE WHEN count(*)=1 THEN min(decrypted_secret) END INTO jwt FROM vault.decrypted_secrets WHERE name='avofis_notice_scheduler_jwt';
 IF gate IS NULL OR length(gate) NOT BETWEEN 40 AND 512 OR jwt IS NULL OR length(jwt)>4096 OR jwt !~ '^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$' THEN RETURN 0; END IF;
 -- Explicit per-channel activation is only performed after the provider has passed a controlled test.
 FOREACH ch IN ARRAY ARRAY['email','sms','whatsapp'] LOOP
   SELECT count(*)=1 AND coalesce(bool_and(decrypted_secret='true'),false) INTO enabled
     FROM vault.decrypted_secrets WHERE name='avofis_notice_schedule_'||ch;
   IF NOT enabled THEN CONTINUE; END IF;
   IF ch='email' THEN
     IF NOT EXISTS(SELECT 1 FROM avofis_intake_private.offer_notices n WHERE n.channel='email' AND n.status IN ('PENDING','SENDING') AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())) THEN CONTINUE; END IF;
     endpoint:='avofis-offer-email-delivery';
   ELSE
     IF NOT EXISTS(SELECT 1 FROM avofis_intake_private.offer_notices n JOIN public.avofis_intake i ON i.id=n.intake_id JOIN avofis_intake_private.phone_notice_preference p ON p.owner_id=i.owner_id WHERE n.channel IN ('sms','whatsapp') AND p.channel=ch AND n.status IN ('PENDING','SENDING') AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())) THEN CONTINUE; END IF;
     endpoint:='avofis-offer-phone-delivery';
   END IF;
   -- No recipient, offer, customer, or message body is passed from the scheduler.
   PERFORM net.http_post(url:='https://akigckpsktdxudumiwvm.supabase.co/functions/v1/'||endpoint,
       body:='{}'::jsonb,headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||jwt,'x-avofis-notice-secret',gate,'x-avofis-notice-channel',ch),timeout_milliseconds:=45000);
   queued:=queued+1;
 END LOOP;
 RETURN queued;
END $fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.dispatch_notice_queue() FROM PUBLIC,anon,authenticated,service_role;
