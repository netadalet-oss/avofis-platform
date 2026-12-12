-- Vault-owned random gate; the Edge Function sends only its SHA-256 digest for validation.
CREATE FUNCTION public.avofis_scheduler_gate(p_digest text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT coalesce(p_digest ~ '^[0-9a-f]{64}$' AND count(*)=1 AND bool_and(length(decrypted_secret)=64 AND encode(sha256(convert_to(decrypted_secret,'UTF8')),'hex')=p_digest),false)
 FROM vault.decrypted_secrets WHERE name='avofis_notice_cron_secret'
$fn$;
REVOKE ALL ON FUNCTION public.avofis_scheduler_gate(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.avofis_scheduler_gate(text) TO service_role;
CREATE FUNCTION avofis_intake_private.scheduler_https(p_channel text) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE gate text; jwt text; code integer;
BEGIN
 IF p_channel IS NULL OR p_channel NOT IN ('probe','email','sms','whatsapp') THEN RETURN 0; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) r(role_name)
    WHERE has_schema_privilege(r.role_name,'avofis_notice_http','USAGE') OR has_schema_privilege(r.role_name,'avofis_notice_http','CREATE')) THEN RETURN 0; END IF;
 SELECT CASE WHEN count(*)=1 THEN min(decrypted_secret) END INTO gate FROM vault.decrypted_secrets WHERE name='avofis_notice_cron_secret';
 SELECT CASE WHEN count(*)=1 THEN min(decrypted_secret) END INTO jwt FROM vault.decrypted_secrets WHERE name='avofis_notice_scheduler_jwt';
 IF gate IS NULL OR gate !~ '^[0-9a-f]{64}$' OR jwt IS NULL OR length(jwt)>4096 OR jwt !~ '^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$' THEN RETURN 0; END IF;
 BEGIN
   PERFORM avofis_notice_http.http_reset_curlopt();
   PERFORM set_config('http.curlopt_timeout_ms','45000',true);
   PERFORM set_config('http.curlopt_connecttimeout_ms','5000',true);
   PERFORM set_config('http.curlopt_followlocation','0',true);
   PERFORM set_config('http.curlopt_ssl_verifypeer','1',true);
   PERFORM set_config('http.curlopt_ssl_verifyhost','2',true);
   SELECT h.status INTO code FROM avofis_notice_http.http(ROW('POST','https://akigckpsktdxudumiwvm.supabase.co/functions/v1/avofis-scheduler-delivery',
     ARRAY[ROW('Authorization','Bearer '||jwt)::avofis_notice_http.http_header,ROW('x-avofis-notice-secret',gate)::avofis_notice_http.http_header,ROW('x-avofis-notice-channel',p_channel)::avofis_notice_http.http_header],
     'application/json','{}')::avofis_notice_http.http_request) h;
   PERFORM avofis_notice_http.http_reset_curlopt();
   RETURN coalesce(code,-1);
 EXCEPTION WHEN OTHERS THEN
   -- Do not include SQLERRM, URL headers or provider response text in logs.
   RETURN -1;
 END;
END $fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.scheduler_https(text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION avofis_intake_private.dispatch_notice_queue() RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE ch text; enabled boolean; completed integer:=0; code integer;
BEGIN
 IF NOT pg_try_advisory_xact_lock(722692126,20261212) THEN RETURN 0; END IF;
 FOREACH ch IN ARRAY ARRAY['email','sms','whatsapp'] LOOP
   SELECT count(*)=1 AND coalesce(bool_and(decrypted_secret='true'),false) INTO enabled FROM vault.decrypted_secrets WHERE name='avofis_notice_schedule_'||ch;
   IF NOT enabled THEN CONTINUE; END IF;
   IF ch='email' THEN
      IF NOT EXISTS(SELECT 1 FROM avofis_intake_private.offer_notices n WHERE n.channel='email' AND n.status IN ('PENDING','SENDING') AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())) THEN CONTINUE; END IF;
   ELSE
      IF NOT EXISTS(SELECT 1 FROM avofis_intake_private.offer_notices n JOIN public.avofis_intake i ON i.id=n.intake_id JOIN avofis_intake_private.phone_notice_preference p ON p.owner_id=i.owner_id WHERE n.channel IN ('sms','whatsapp') AND p.channel=ch AND n.status IN ('PENDING','SENDING') AND (n.lease_until IS NULL OR n.lease_until<=clock_timestamp())) THEN CONTINUE; END IF;
   END IF;
   code:=avofis_intake_private.scheduler_https(ch);
   IF code=200 THEN completed:=completed+1;
   ELSE RAISE WARNING 'notice scheduler channel % HTTP status % (not delivery)',ch,code; END IF;
 END LOOP;
 RETURN completed;
END $fn$;
REVOKE ALL ON FUNCTION avofis_intake_private.dispatch_notice_queue() FROM PUBLIC,anon,authenticated,service_role;
