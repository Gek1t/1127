CREATE TABLE `club_recoveries` (
	`account_id` text PRIMARY KEY NOT NULL,
	`requested_at` text NOT NULL,
	`resolved_at` text,
	FOREIGN KEY (`account_id`) REFERENCES `club_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `club_accounts` ADD `real_name` text;--> statement-breakpoint
ALTER TABLE `club_accounts` ADD `student_id` text;--> statement-breakpoint
ALTER TABLE `club_accounts` ADD `must_change` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `one_club_student_id` ON `club_accounts` (`student_id`);