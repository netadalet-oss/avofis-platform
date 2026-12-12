-- New private HTTP extension schema; no credential-bearing asynchronous queue.
CREATE SCHEMA avofis_notice_http;
REVOKE ALL ON SCHEMA avofis_notice_http FROM PUBLIC,anon,authenticated,service_role;
CREATE EXTENSION http WITH SCHEMA avofis_notice_http;
REVOKE ALL ON SCHEMA avofis_notice_http FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA avofis_notice_http FROM PUBLIC,anon,authenticated,service_role;
