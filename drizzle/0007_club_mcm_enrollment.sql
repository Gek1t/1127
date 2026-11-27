CREATE TABLE club_mcm_enrollment (member_id TEXT PRIMARY KEY NOT NULL REFERENCES club_members(id) ON DELETE CASCADE);
--> statement-breakpoint
CREATE TABLE club_candidate_slots (
  member_id TEXT NOT NULL REFERENCES club_members(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 4),
  PRIMARY KEY(member_id,slot),
  UNIQUE(member_id,candidate_id)
);
