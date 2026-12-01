CREATE TABLE IF NOT EXISTS rate_limit_windows (
  rate_key TEXT PRIMARY KEY,
  request_count INTEGER NOT NULL CHECK (request_count >= 0),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_windows_expires_at
  ON rate_limit_windows(expires_at);
