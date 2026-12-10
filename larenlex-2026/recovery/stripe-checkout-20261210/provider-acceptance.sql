-- Sandbox only: evidence from independent Stripe API readback, not a webhook receipt or order.
CREATE TABLE llx_payment_sandbox.provider_acceptance (
  stripe_session_id text PRIMARY KEY CHECK(stripe_session_id LIKE 'cs_test_%'),
  stripe_payment_intent_id text NOT NULL UNIQUE CHECK(stripe_payment_intent_id LIKE 'pi_%'),
  checkout_completed_event_id text NOT NULL UNIQUE CHECK(checkout_completed_event_id LIKE 'evt_%'),
  payment_succeeded_event_id text NOT NULL UNIQUE CHECK(payment_succeeded_event_id LIKE 'evt_%'),
  amount_cents integer NOT NULL CHECK(amount_cents > 0),
  currency text NOT NULL CHECK(currency = 'eur'),
  livemode boolean NOT NULL CHECK(livemode = false),
  provider_completed_at timestamptz NOT NULL,
  observed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  source text NOT NULL CHECK(source = 'connector_readback'),
  portal_webhook_verified boolean NOT NULL DEFAULT false CHECK(portal_webhook_verified = false),
  portal_order_created boolean NOT NULL DEFAULT false CHECK(portal_order_created = false)
);
REVOKE ALL ON llx_payment_sandbox.provider_acceptance FROM PUBLIC;
