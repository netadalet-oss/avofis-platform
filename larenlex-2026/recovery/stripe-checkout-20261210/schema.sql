-- Isolated sandbox schema; do not install in production without acceptance.
CREATE SCHEMA llx_payment_sandbox;
REVOKE ALL ON SCHEMA llx_payment_sandbox FROM PUBLIC;
CREATE TABLE llx_payment_sandbox.orders(
 id uuid PRIMARY KEY,
 owner_id uuid NOT NULL,
 amount_cents integer NOT NULL CHECK(amount_cents BETWEEN 1 AND 99999999),
 currency text NOT NULL CHECK(currency='eur'),
 -- The trusted offer/invoice adapter must establish this before inserting.
 approved_at timestamptz NOT NULL,
 tax_policy text NOT NULL CHECK(tax_policy='SYNTHETIC_GROSS_ONLY'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 status text NOT NULL DEFAULT 'APPROVED' CHECK(status IN ('APPROVED','STARTING','OPEN','PENDING','FAILED','EXPIRED','PAID')),
 stripe_session_id text UNIQUE,
 stripe_url text,
 checkout_params jsonb,
 started_at timestamptz,
 CHECK((checkout_params IS NULL)=(started_at IS NULL)),
 CHECK(stripe_session_id IS NOT NULL OR status IN ('APPROVED','STARTING'))
);
CREATE TABLE llx_payment_sandbox.events(
 event_id text PRIMARY KEY,
 order_id uuid NOT NULL REFERENCES llx_payment_sandbox.orders(id),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON ALL TABLES IN SCHEMA llx_payment_sandbox FROM PUBLIC;

-- Independent audit of state transitions recovered by authenticated provider readback.
CREATE TABLE llx_payment_sandbox.reconciliations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id uuid NOT NULL REFERENCES llx_payment_sandbox.orders(id),
 actor_id uuid NOT NULL,
 previous_status text NOT NULL CHECK(previous_status IN ('APPROVED','STARTING','OPEN','PENDING','FAILED','EXPIRED','PAID')),
 resulting_status text NOT NULL CHECK(resulting_status IN ('APPROVED','STARTING','OPEN','PENDING','FAILED','EXPIRED','PAID')),
 stripe_session_id text NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(previous_status<>resulting_status)
);
REVOKE ALL ON llx_payment_sandbox.reconciliations FROM PUBLIC;
