-- One account can have several passkeys, one per device. Each has its own rule in the wallet contract.
ALTER TABLE passkeys DROP CONSTRAINT passkeys_user_id_key;
CREATE INDEX passkeys_user ON passkeys (user_id);
ALTER TABLE passkeys ADD COLUMN rule_id integer NOT NULL DEFAULT 0;
ALTER TABLE passkeys ADD COLUMN label varchar(40) NOT NULL DEFAULT 'First device';

-- Which device a session belongs to. Removing the device ends its sessions too.
ALTER TABLE sessions ADD COLUMN credential_id text REFERENCES passkeys(credential_id) ON DELETE CASCADE;
UPDATE sessions s SET credential_id = p.credential_id FROM passkeys p WHERE p.user_id = s.user_id;

-- An open invitation for a new device. The passkey columns fill in once that device answers.
CREATE TABLE device_links (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  credential_id text,
  public_key text,
  backup text,
  label varchar(40),
  expires_at timestamptz NOT NULL
);
