CREATE TABLE IF NOT EXISTS club_admins (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES club_accounts(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
