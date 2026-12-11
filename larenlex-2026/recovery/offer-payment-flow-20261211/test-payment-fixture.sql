CREATE FUNCTION avofis_intake_private.complete_test_payment(p_id uuid,p_version integer,p_amount integer,p_reference text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE f avofis_intake_private.offer_flow%ROWTYPE; n text;
BEGIN
 IF p_reference IS NULL OR p_reference !~ '^fixture_[A-Za-z0-9_-]{12,100}$' THEN RAISE EXCEPTION 'synthetic receipt only';END IF;
 SELECT * INTO f FROM avofis_intake_private.offer_flow WHERE intake_id=p_id FOR UPDATE;
 IF NOT FOUND OR f.offer_version<>p_version OR f.amount_cents<>p_amount THEN RAISE EXCEPTION 'payment mismatch';END IF;
 IF f.phase='TEST_COMPLETE' AND f.test_receipt=p_reference THEN RETURN f.test_number;END IF;
 IF f.phase<>'FORM_READY' THEN RAISE EXCEPTION 'not ready';END IF;
 n:='TEST-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24));
 UPDATE avofis_intake_private.offer_flow SET phase='TEST_COMPLETE',test_number=n,test_receipt=p_reference,updated_at=clock_timestamp() WHERE intake_id=p_id;
 INSERT INTO avofis_intake_private.offer_events(intake_id,event) VALUES(p_id,'TEST_COMPLETE');RETURN n;
END $$;
REVOKE ALL ON FUNCTION avofis_intake_private.complete_test_payment(uuid,integer,integer,text) FROM PUBLIC,anon,authenticated;
