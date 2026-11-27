ALTER TABLE club_projects ADD COLUMN track TEXT NOT NULL DEFAULT 'autonomous';--> statement-breakpoint
ALTER TABLE club_projects ADD COLUMN stage TEXT NOT NULL DEFAULT 'recruiting';--> statement-breakpoint
ALTER TABLE club_projects ADD COLUMN looking_for TEXT NOT NULL DEFAULT '[]';--> statement-breakpoint
ALTER TABLE club_projects ADD COLUMN tech_stack TEXT NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE club_projects ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE club_projects ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';
