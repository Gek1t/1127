CREATE TABLE club_competition_entries (
  competition_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  team_size INTEGER NOT NULL CHECK(team_size BETWEEN 2 AND 5),
  joined_at TEXT NOT NULL,
  PRIMARY KEY (competition_id, member_id)
);
--> statement-breakpoint
CREATE TABLE club_competition_teams (
  id TEXT PRIMARY KEY,
  competition_id TEXT NOT NULL,
  team_size INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (competition_id, id)
);
--> statement-breakpoint
CREATE TABLE club_competition_rosters (
  competition_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  team_id TEXT NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0 CHECK(confirmed IN (0,1)),
  PRIMARY KEY (competition_id, member_id),
  FOREIGN KEY (competition_id, member_id) REFERENCES club_competition_entries(competition_id, member_id) ON DELETE CASCADE,
  FOREIGN KEY (competition_id, team_id) REFERENCES club_competition_teams(competition_id, id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX club_competition_queue ON club_competition_entries(competition_id, team_size, joined_at, member_id);
--> statement-breakpoint
CREATE INDEX club_competition_team_roster ON club_competition_rosters(team_id);
