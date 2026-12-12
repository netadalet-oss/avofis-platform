-- Test doubles for managed-network ACL guard. Only fixture database.
ALTER FUNCTION net.http_post(text,jsonb,jsonb,integer) RENAME TO fixture_http_post;
CREATE FUNCTION net.http_post(url text,body jsonb,params jsonb DEFAULT '{}'::jsonb,headers jsonb DEFAULT '{}'::jsonb,timeout_milliseconds int DEFAULT 2000) RETURNS bigint LANGUAGE sql AS $$SELECT net.fixture_http_post(url,body,headers,timeout_milliseconds)$$;
REVOKE ALL ON SCHEMA net FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA net FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA net FROM PUBLIC,anon,authenticated;
CREATE TABLE net.http_request_queue(id integer);
CREATE TABLE net._http_response(id integer);
REVOKE ALL ON net.http_request_queue,net._http_response FROM PUBLIC,anon,authenticated;
