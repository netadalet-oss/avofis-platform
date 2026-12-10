-- Run only in isolated test DB as migration owner. Runtime cannot create an approved order.
GRANT USAGE ON SCHEMA llx_payment_sandbox TO llx_payment_runtime;
GRANT SELECT ON llx_payment_sandbox.orders TO llx_payment_runtime;
GRANT UPDATE(status,stripe_session_id,stripe_url,checkout_params,started_at) ON llx_payment_sandbox.orders TO llx_payment_runtime;
GRANT SELECT,INSERT ON llx_payment_sandbox.events TO llx_payment_runtime;

GRANT INSERT ON llx_payment_sandbox.reconciliations TO llx_payment_runtime;
