-- Synthetic accounts only; no real user data.
CREATE TABLE auth.users(id uuid PRIMARY KEY,email_confirmed_at timestamptz);
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001',now()),('00000000-0000-4000-8000-000000000002',now()),('00000000-0000-4000-8000-000000000003',now()),('00000000-0000-4000-8000-000000000004',NULL);
