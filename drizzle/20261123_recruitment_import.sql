ALTER TABLE club_recruitment_knowledge ADD COLUMN source TEXT NOT NULL DEFAULT 'manual';
--> statement-breakpoint
CREATE TABLE club_recruitment_document (
 id INTEGER PRIMARY KEY CHECK(id=1),
 filename TEXT NOT NULL DEFAULT '',
 version INTEGER NOT NULL DEFAULT 0,
 revision TEXT NOT NULL DEFAULT '',
 imported_at TEXT
);
--> statement-breakpoint
INSERT OR IGNORE INTO club_recruitment_document(id) VALUES(1);
