-- People who can sign in to the JIIC Desk. Cloudflare Access checks the email;
-- this table gives each person a role. Emails in the DESK_ADMINS setting are
-- always admins, so the first admin needs no row here.
CREATE TABLE IF NOT EXISTS desk_users (
  email TEXT PRIMARY KEY,                 -- lower case
  name TEXT,
  role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin','editor','results')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  added_by TEXT,
  last_seen TEXT
);
CREATE INDEX IF NOT EXISTS audit_recent ON audit_log (at DESC);
