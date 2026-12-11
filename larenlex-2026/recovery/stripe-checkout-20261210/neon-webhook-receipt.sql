-- Sandbox only: signed transport receipts, not fulfillment or order status.
CREATE TABLE llx_payment_sandbox.webhook_receipts (
 event_id text PRIMARY KEY CHECK(event_id ~ '^evt_[A-Za-z0-9]+$'),
 event_type text NOT NULL CHECK(event_type IN ('checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired','payment_intent.succeeded')),
 object_id text NOT NULL CHECK(object_id ~ '^(cs_test_|pi_)[A-Za-z0-9_]+$'),
 event_created bigint NOT NULL CHECK(event_created > 0),
 payload_sha256 text NOT NULL CHECK(payload_sha256 ~ '^[0-9a-f]{64}$'),
 received_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON llx_payment_sandbox.webhook_receipts FROM PUBLIC;
GRANT INSERT(event_id,event_type,object_id,event_created,payload_sha256) ON llx_payment_sandbox.webhook_receipts TO llx_payment_runtime;
GRANT SELECT(event_id) ON llx_payment_sandbox.webhook_receipts TO llx_payment_runtime;
