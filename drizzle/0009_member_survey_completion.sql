ALTER TABLE submissions ADD COLUMN member_id TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX one_response_per_member ON submissions(survey_id, member_id) WHERE member_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX survey_completion_by_member ON submissions(member_id) WHERE member_id IS NOT NULL;
