CREATE ROLE service_role NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO service_role;
ALTER TABLE auth.users ADD COLUMN email text;
UPDATE auth.users SET email=CASE id::text WHEN '00000000-0000-4000-8000-000000000002' THEN 'fixture@example.invalid' ELSE id::text||'@example.invalid' END;
