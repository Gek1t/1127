import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/sqlite-core";
export const surveys = sqliteTable("surveys", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull(),
  questions: text("questions").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  version: integer("version").notNull().default(1),
});
export const submissions = sqliteTable(
  "submissions",
  {
    id: text("id").primaryKey(),
    surveyId: text("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    visitor: text("visitor").notNull(),
    answers: text("answers").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("one_response_per_visitor").on(t.surveyId, t.visitor)],
);
export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  expires: integer("expires").notNull(),
});
export const attempts = sqliteTable("attempts", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  reset: integer("reset").notNull(),
});

export const clubMembers = sqliteTable("club_members", {
  id: text("id").primaryKey(),
  profile: text("profile").notNull(),
  report: text("report"),
  assessmentId: text("assessment_id"),
  teamId: text("team_id"),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
export const clubQuestions = sqliteTable("club_questions", {
  id: text("id").primaryKey(),
  dimension: text("dimension").notNull(),
  content: text("content").notNull(),
  enabled: integer("enabled").notNull().default(1),
  updatedAt: text("updated_at").notNull(),
});
export const clubRuns = sqliteTable("club_runs", {
  id: text("id").primaryKey(),
  memberId: text("member_id").notNull(),
  snapshot: text("snapshot").notNull(),
  answers: text("answers"),
  analysis: text("analysis"),
  createdAt: text("created_at").notNull(),
  completedAt: text("completed_at"),
  status: text("status").notNull().default("active"),
});
export const clubVisibility = sqliteTable(
  "club_visibility",
  {
    runId: text("run_id").notNull().references(() => clubRuns.id, { onDelete: "cascade" }),
    eventId: text("event_id").notNull(),
    durationMs: integer("duration_ms"),
  },
  (t) => [primaryKey({ columns: [t.runId, t.eventId] })],
);
export const clubChoices = sqliteTable(
  "club_choices",
  {
    id: text("id").primaryKey(),
    source: text("source").notNull(),
    target: text("target").notNull(),
    choice: text("choice").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("one_club_choice").on(t.source, t.target)],
);
export const clubTeams = sqliteTable("club_teams", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  members: text("members").notNull(),
  confirmations: text("confirmations").notNull(),
  status: text("status").notNull(),
  note: text("note").notNull(),
  createdAt: text("created_at").notNull(),
});
export const clubNotices = sqliteTable("club_notices", {
  photo: text("photo"),
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  kind: text("kind").notNull(),
  eventAt: text("event_at"),
  location: text("location"),
  status: text("status").notNull(),
  createdAt: text("created_at").notNull(),
});
export const clubAttendance = sqliteTable(
  "club_attendance",
  {
    id: text("id").primaryKey(),
    noticeId: text("notice_id").notNull(),
    memberId: text("member_id").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("one_event_member").on(t.noticeId, t.memberId)],
);
export const clubAudit = sqliteTable("club_audit", {
  id: text("id").primaryKey(),
  action: text("action").notNull(),
  detail: text("detail").notNull(),
  createdAt: text("created_at").notNull(),
});
export const clubRoster = sqliteTable("club_roster", {
  memberId: text("member_id").primaryKey(),
  teamId: text("team_id")
    .notNull()
    .references(() => clubTeams.id, { onDelete: "cascade" }),
});
export const clubAccounts = sqliteTable(
  "club_accounts",
  {
    id: text("id").primaryKey(),
    username: text("username").notNull(),
    realName: text("real_name"),
    studentId: text("student_id"),
    mustChange: integer("must_change").notNull().default(0),
    salt: text("salt").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("one_club_account").on(t.username),
    uniqueIndex("one_club_student_id").on(t.studentId),
  ],
);
export const clubSessions = sqliteTable("club_sessions", {
  token: text("token").primaryKey(),
  accountId: text("account_id").notNull(),
  expires: integer("expires").notNull(),
});

export const clubRecoveries = sqliteTable("club_recoveries", {
  accountId: text("account_id").primaryKey().references(() => clubAccounts.id),
  requestedAt: text("requested_at").notNull(),
  resolvedAt: text("resolved_at"),
});
