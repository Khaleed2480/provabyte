CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('client', 'freelancer', 'arbiter')),
  password_hash text,
  google_id text UNIQUE,
  auth_provider text NOT NULL CHECK (auth_provider IN ('google', 'email')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  public_key text NOT NULL UNIQUE,
  encrypted_secret text NOT NULL,
  active_mode text NOT NULL DEFAULT 'managed' CHECK (active_mode IN ('managed', 'varial')),
  varial_public_key text,
  usdc_trustline_ready boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE faucet_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount integer NOT NULL,
  tx_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX faucet_claims_user ON faucet_claims (user_id, created_at);

CREATE TABLE freelancer_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  avatar_url text,
  headline text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  skills text[] NOT NULL DEFAULT '{}',
  portfolio_links text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  freelancer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(120) NOT NULL,
  category varchar(40) NOT NULL,
  description text NOT NULL,
  starting_price_usdc numeric(18, 2) NOT NULL CHECK (starting_price_usdc > 0),
  delivery_days integer NOT NULL CHECK (delivery_days > 0),
  sample_links text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search tsvector GENERATED ALWAYS AS (to_tsvector('english', title || ' ' || description)) STORED
);
CREATE INDEX listings_browse ON listings (status, category, starting_price_usdc, delivery_days);
CREATE INDEX listings_search ON listings USING gin (search);
CREATE INDEX listings_owner ON listings (freelancer_id);

-- One conversation per client and freelancer pair, as the PRD asks.
CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  freelancer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES listings(id) ON DELETE SET NULL,
  client_read_seq bigint NOT NULL DEFAULT 0,
  freelancer_read_seq bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, freelancer_id),
  CHECK (client_id <> freelancer_id)
);

CREATE TABLE messages (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES users(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('text', 'event')),
  body text NOT NULL,
  event text,
  agreement_id integer,
  milestone_index integer,
  tx_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_thread ON messages (conversation_id, seq);

-- Readable terms for an on-chain agreement. The chain holds only their fingerprints.
CREATE TABLE agreement_terms (
  agreement_id integer PRIMARY KEY,
  conversation_id uuid REFERENCES conversations(id) ON DELETE SET NULL,
  milestones jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE briefs (
  hash text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  salt text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE deliveries (
  agreement_id integer NOT NULL,
  milestone_index integer NOT NULL,
  file_hash text NOT NULL,
  note text NOT NULL DEFAULT '',
  link text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (agreement_id, milestone_index)
);

-- One row per transaction we prepared, so its effects are recorded exactly once.
CREATE TABLE transactions (
  hash text PRIMARY KEY,
  action text NOT NULL,
  address text NOT NULL,
  agreement_id integer,
  milestone_index integer,
  context jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'prepared' CHECK (status IN ('prepared', 'sent', 'success', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX transactions_agreement ON transactions (agreement_id, created_at)
