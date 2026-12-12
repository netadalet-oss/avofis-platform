-- Mock HTTP composite types, no actual transport in CI.
CREATE SCHEMA avofis_notice_http;
REVOKE ALL ON SCHEMA avofis_notice_http FROM PUBLIC,anon,authenticated,service_role;
CREATE TYPE avofis_notice_http.http_header AS (field varchar,value varchar);
CREATE TYPE avofis_notice_http.http_request AS (method varchar,uri varchar,headers avofis_notice_http.http_header[],content_type varchar,content varchar);
CREATE TYPE avofis_notice_http.http_response AS (status integer,content_type varchar,headers avofis_notice_http.http_header[],content varchar);
CREATE TABLE avofis_notice_http.calls(channel text,uri text);
CREATE FUNCTION avofis_notice_http.http_reset_curlopt() RETURNS boolean LANGUAGE sql AS $$SELECT true$$;
CREATE FUNCTION avofis_notice_http.http(r avofis_notice_http.http_request) RETURNS avofis_notice_http.http_response LANGUAGE plpgsql AS $$DECLARE ch text; BEGIN SELECT h.value INTO ch FROM unnest(r.headers) h WHERE h.field='x-avofis-notice-channel';INSERT INTO avofis_notice_http.calls VALUES(ch,r.uri);RETURN ROW(CASE WHEN ch='probe' THEN 204 ELSE 200 END,'application/json',NULL,'{}')::avofis_notice_http.http_response;END$$;
