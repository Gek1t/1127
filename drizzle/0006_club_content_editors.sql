CREATE TABLE club_content_editors (
  account_id TEXT PRIMARY KEY NOT NULL REFERENCES club_accounts(id) ON DELETE CASCADE
);
