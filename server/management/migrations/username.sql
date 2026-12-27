CREATE TABLE IF NOT EXISTS login_aliases (
  username TEXT PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email_cipher TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_rate (
  bucket TEXT PRIMARY KEY,
  window_id INTEGER NOT NULL,
  count INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_rate_window ON login_rate(window_id);

CREATE TABLE IF NOT EXISTS registration_window (
  id INTEGER PRIMARY KEY CHECK(id=1),
  open_until INTEGER NOT NULL
);
