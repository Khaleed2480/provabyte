-- Passkey accounts have no email and no server-held key.
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users DROP CONSTRAINT users_auth_provider_check;
ALTER TABLE users ADD CONSTRAINT users_auth_provider_check CHECK (auth_provider IN ('google', 'email', 'passkey'));
ALTER TABLE wallets ALTER COLUMN encrypted_secret DROP NOT NULL;
ALTER TABLE wallets DROP CONSTRAINT wallets_active_mode_check;
ALTER TABLE wallets ADD CONSTRAINT wallets_active_mode_check CHECK (active_mode IN ('managed', 'varial', 'passkey'));

CREATE TABLE passkeys (
  credential_id text PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  public_key text NOT NULL,
  counter bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Single use numbers behind each passkey ceremony.
CREATE TABLE passkey_nonces (
  nonce text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('register', 'login')),
  expires_at timestamptz NOT NULL
);

-- For passkey wallets: the exact call and permission that were offered for signing.
ALTER TABLE transactions ADD COLUMN invocation text;
ALTER TABLE transactions ADD COLUMN auth text;

CREATE TABLE jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(120) NOT NULL,
  category varchar(40) NOT NULL,
  description text NOT NULL,
  budget_usdc numeric(18, 2) NOT NULL CHECK (budget_usdc > 0),
  delivery_days integer NOT NULL CHECK (delivery_days > 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'filled', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  search tsvector GENERATED ALWAYS AS (to_tsvector('english', title || ' ' || description)) STORED
);
CREATE INDEX jobs_browse ON jobs (status, category, created_at);
CREATE INDEX jobs_search ON jobs USING gin (search);
CREATE INDEX jobs_owner ON jobs (client_id);

CREATE TABLE proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  freelancer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message text NOT NULL,
  price_usdc numeric(18, 2) NOT NULL CHECK (price_usdc > 0),
  delivery_days integer NOT NULL CHECK (delivery_days > 0),
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'hired', 'withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, freelancer_id)
);
CREATE INDEX proposals_freelancer ON proposals (freelancer_id);
-- A job is won once, even if two hire clicks race.
CREATE UNIQUE INDEX proposals_one_hire ON proposals (job_id) WHERE status = 'hired';

ALTER TABLE conversations ADD COLUMN job_id uuid REFERENCES jobs(id) ON DELETE SET NULL
