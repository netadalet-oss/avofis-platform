CREATE ROLE service_role NOLOGIN;
ALTER TABLE auth.users ADD COLUMN email text, ADD COLUMN phone text;
UPDATE auth.users SET email='fixture@example.invalid' WHERE id='00000000-0000-4000-8000-000000000002';
UPDATE auth.users SET phone='+31600000000' WHERE id='00000000-0000-4000-8000-000000000003';
