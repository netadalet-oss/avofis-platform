CREATE ROLE llx_payment_runtime NOLOGIN;
CREATE FUNCTION public.assert_true(v boolean,label text) RETURNS void LANGUAGE plpgsql AS $$BEGIN IF v IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %',label; END IF; RAISE NOTICE 'PASS: %',label; END$$;
CREATE FUNCTION public.expect_denied(q text,label text) RETURNS void LANGUAGE plpgsql AS $$BEGIN BEGIN EXECUTE q; EXCEPTION WHEN insufficient_privilege OR raise_exception THEN RAISE NOTICE 'PASS: %',label; RETURN; END; RAISE EXCEPTION 'FAIL: %',label;END$$;
