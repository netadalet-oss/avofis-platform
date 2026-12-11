-- ISOLATED TEST DATABASE ONLY. No production identities, payments, or case numbers.
DO $$ BEGIN
 IF current_database() NOT IN ('avofis_payment_sandbox','offer_payment_ci') THEN RAISE EXCEPTION 'sandbox database required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='llx_payment_runtime') THEN RAISE EXCEPTION 'restricted runtime required'; END IF;
END $$;
CREATE TABLE llx_payment_sandbox.offer_links(
 order_id uuid PRIMARY KEY REFERENCES llx_payment_sandbox.orders(id),
 synthetic_offer_id uuid NOT NULL UNIQUE,
 owner_id uuid NOT NULL,
 offer_version integer NOT NULL CHECK(offer_version>0),
 amount_cents integer NOT NULL CHECK(amount_cents BETWEEN 1 AND 99999999),
 currency text NOT NULL CHECK(currency='eur'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE llx_payment_sandbox.test_cases(
 order_id uuid PRIMARY KEY REFERENCES llx_payment_sandbox.offer_links(order_id),
 event_id text NOT NULL UNIQUE REFERENCES llx_payment_sandbox.events(event_id),
 test_number text NOT NULL UNIQUE CHECK(test_number ~ '^TEST-[0-9A-F]{24}$'),
 completed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON llx_payment_sandbox.offer_links,llx_payment_sandbox.test_cases FROM PUBLIC,llx_payment_runtime;
CREATE FUNCTION llx_payment_sandbox.guard_offer_link() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE o llx_payment_sandbox.orders%ROWTYPE;
BEGIN
 SELECT * INTO o FROM llx_payment_sandbox.orders WHERE id=NEW.order_id FOR UPDATE;
 IF NOT FOUND OR o.owner_id<>NEW.owner_id OR o.amount_cents<>NEW.amount_cents OR o.currency<>NEW.currency
 OR o.status<>'APPROVED' OR o.stripe_session_id IS NOT NULL OR o.started_at IS NOT NULL
 OR o.tax_policy<>'SYNTHETIC_GROSS_ONLY' THEN RAISE EXCEPTION 'offer order binding mismatch'; END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER llx_guard_offer_link BEFORE INSERT ON llx_payment_sandbox.offer_links FOR EACH ROW EXECUTE FUNCTION llx_payment_sandbox.guard_offer_link();
CREATE FUNCTION llx_payment_sandbox.fulfill_test_case() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE o llx_payment_sandbox.orders%ROWTYPE; l llx_payment_sandbox.offer_links%ROWTYPE;
BEGIN
 SELECT * INTO l FROM llx_payment_sandbox.offer_links WHERE order_id=NEW.order_id;
 IF NOT FOUND THEN RETURN NEW; END IF;
 SELECT * INTO o FROM llx_payment_sandbox.orders WHERE id=NEW.order_id FOR UPDATE;
 IF NOT FOUND OR o.owner_id<>l.owner_id OR o.amount_cents<>l.amount_cents OR o.currency<>l.currency THEN RAISE EXCEPTION 'bound order mismatch'; END IF;
 IF o.status<>'PAID' THEN RETURN NEW; END IF;
 IF o.stripe_session_id IS NULL OR left(o.stripe_session_id,8)<>'cs_test_' OR o.checkout_params IS NULL OR o.started_at IS NULL
 OR o.checkout_params->>'client_reference_id' IS DISTINCT FROM o.id::text
 OR o.checkout_params->'metadata'->>'llx_order_id' IS DISTINCT FROM o.id::text
 OR NEW.event_id !~ '^evt_[A-Za-z0-9_]+$' THEN RAISE EXCEPTION 'verified sandbox order required'; END IF;
 INSERT INTO llx_payment_sandbox.test_cases(order_id,event_id,test_number)
 VALUES(o.id,NEW.event_id,'TEST-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24)))
 ON CONFLICT(order_id) DO NOTHING;
 RETURN NEW;
END $fn$;
CREATE TRIGGER llx_fulfill_test_case AFTER INSERT ON llx_payment_sandbox.events FOR EACH ROW EXECUTE FUNCTION llx_payment_sandbox.fulfill_test_case();
CREATE FUNCTION llx_payment_sandbox.read_test_case(p_order uuid,p_owner uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT c.test_number FROM llx_payment_sandbox.test_cases c
 JOIN llx_payment_sandbox.offer_links l ON l.order_id=c.order_id
 WHERE c.order_id=p_order AND l.owner_id=p_owner
$fn$;
REVOKE ALL ON FUNCTION llx_payment_sandbox.guard_offer_link(),llx_payment_sandbox.fulfill_test_case(),llx_payment_sandbox.read_test_case(uuid,uuid) FROM PUBLIC,llx_payment_runtime;
GRANT EXECUTE ON FUNCTION llx_payment_sandbox.read_test_case(uuid,uuid) TO llx_payment_runtime;
