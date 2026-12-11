ALTER TABLE auth.users ADD COLUMN phone_confirmed_at timestamptz;
UPDATE auth.users SET email_confirmed_at=NULL,phone_confirmed_at=now() WHERE id='00000000-0000-4000-8000-000000000003';
