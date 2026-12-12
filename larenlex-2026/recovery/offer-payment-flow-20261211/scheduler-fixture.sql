-- Test doubles only: never deploy this file.
CREATE SCHEMA vault;
CREATE TABLE vault.decrypted_secrets(name text,decrypted_secret text);
CREATE SCHEMA net;
CREATE TABLE net.requests(id bigint GENERATED ALWAYS AS IDENTITY,url text,body jsonb,headers jsonb,timeout_ms int);
CREATE FUNCTION net.http_post(url text,body jsonb,headers jsonb,timeout_milliseconds int) RETURNS bigint LANGUAGE sql AS $$INSERT INTO net.requests(url,body,headers,timeout_ms) VALUES(url,body,headers,timeout_milliseconds) RETURNING id$$;
