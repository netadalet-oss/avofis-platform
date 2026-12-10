-- Isolated Neon sandbox only; no production identity migration.
CREATE TABLE llx_payment_sandbox.identity_allowlist (
 user_id uuid PRIMARY KEY,
 enabled boolean NOT NULL DEFAULT false,
 approved_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON llx_payment_sandbox.identity_allowlist FROM PUBLIC;
-- Deliberately owner-evaluated, non-public view: exposes only allowlisted verified user IDs, not emails or session secrets.
CREATE VIEW llx_payment_sandbox.eligible_identity WITH (security_barrier=true) AS
 SELECT a.user_id FROM llx_payment_sandbox.identity_allowlist a JOIN neon_auth."user" u ON u.id=a.user_id
 WHERE a.enabled IS TRUE AND u."emailVerified" IS TRUE AND u.banned IS NOT TRUE;
REVOKE ALL ON llx_payment_sandbox.eligible_identity FROM PUBLIC;
GRANT SELECT ON llx_payment_sandbox.eligible_identity TO llx_payment_runtime;
