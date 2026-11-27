ALTER TABLE club_competition_entries ADD COLUMN current_size INTEGER CHECK(current_size BETWEEN 1 AND 3);
--> statement-breakpoint
ALTER TABLE club_competition_teams ADD COLUMN name TEXT;
--> statement-breakpoint
CREATE TABLE club_competition_choices (
  competition_id TEXT NOT NULL,
  source TEXT NOT NULL,
  target TEXT NOT NULL,
  PRIMARY KEY (competition_id,source,target),
  FOREIGN KEY (competition_id,source) REFERENCES club_competition_entries(competition_id,member_id) ON DELETE CASCADE,
  FOREIGN KEY (competition_id,target) REFERENCES club_competition_entries(competition_id,member_id) ON DELETE CASCADE
);
