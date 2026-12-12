-- No paid plan upgrade; do not activate any channel until its secure credentials and live acceptance are complete.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
-- Newly installed schemas are not public API surfaces. Prevent customer access to request headers.
REVOKE USAGE ON SCHEMA net,cron FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA net,cron FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA net,cron FROM PUBLIC,anon,authenticated;
