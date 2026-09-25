-- Superadmin role + soft ban
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS "role" text NOT NULL DEFAULT 'user';

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS banned_at timestamptz;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS ban_reason text;

CREATE INDEX IF NOT EXISTS users_role_idx ON users ("role");
CREATE INDEX IF NOT EXISTS users_banned_at_idx ON users (banned_at);
