-- Bytes: what an application or a job post costs. The balance is always the sum of these lines.
CREATE TABLE byte_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount <> 0),
  kind text NOT NULL CHECK (kind IN ('monthly', 'bought', 'apply', 'post', 'returned')),
  -- Says what the line is for, so the same grant, payment or return can never be counted twice.
  ref text NOT NULL UNIQUE,
  job_id uuid REFERENCES jobs(id) ON DELETE SET NULL,
  job_title varchar(120),
  tx_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX byte_entries_user ON byte_entries (user_id, id);
CREATE INDEX byte_entries_job ON byte_entries (job_id);

-- Open jobs close themselves when the client goes silent.
ALTER TABLE jobs ADD COLUMN expires_at timestamptz NOT NULL DEFAULT now() + interval '14 days';
ALTER TABLE jobs DROP CONSTRAINT jobs_status_check;
ALTER TABLE jobs ADD CONSTRAINT jobs_status_check CHECK (status IN ('open', 'filled', 'closed', 'removed'));
-- Set only on the example jobs we post ourselves.
ALTER TABLE jobs ADD COLUMN sample_key text UNIQUE;

CREATE TABLE job_reports (
  job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('fee', 'contact', 'free_work', 'fake', 'other')),
  note varchar(500) NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'upheld', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (job_id, reporter_id)
);
CREATE INDEX job_reports_open ON job_reports (status, created_at);
