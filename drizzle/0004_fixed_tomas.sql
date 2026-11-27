CREATE TABLE `club_visibility` (
	`run_id` text NOT NULL,
	`event_id` text NOT NULL,
	`duration_ms` integer,
	PRIMARY KEY(`run_id`, `event_id`),
	FOREIGN KEY (`run_id`) REFERENCES `club_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
