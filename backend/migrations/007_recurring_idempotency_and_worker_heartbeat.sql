ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS recurring_transaction_id INTEGER,
  ADD COLUMN IF NOT EXISTS recurring_run_date DATE;

ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS transactions_recurring_transaction_id_fkey;

ALTER TABLE transactions
  ADD CONSTRAINT transactions_recurring_transaction_id_fkey
  FOREIGN KEY (recurring_transaction_id)
  REFERENCES recurring_transactions(id)
  ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_recurring_run
  ON transactions(recurring_transaction_id, recurring_run_date)
  WHERE recurring_transaction_id IS NOT NULL AND recurring_run_date IS NOT NULL;

CREATE TABLE IF NOT EXISTS worker_heartbeats (
  worker_name TEXT PRIMARY KEY,
  last_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_success_at TIMESTAMPTZ,
  last_error_at TIMESTAMPTZ,
  last_processed_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
