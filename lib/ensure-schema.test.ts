import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ensureSchema, type SchemaDatabase } from "./ensure-schema";

function wrapSqlite(sqlite: DatabaseSync): SchemaDatabase {
  const makePrepared = (sql: string, args: unknown[] = []) => {
    const stmt = sqlite.prepare(sql);
    return {
      bind(...nextArgs: unknown[]) {
        return makePrepared(sql, nextArgs);
      },
      first<T = Record<string, unknown>>() {
        return (stmt.get(...(args as never[])) as T | undefined) ?? null;
      },
      all<T = Record<string, unknown>>() {
        return { results: stmt.all(...(args as never[])) as T[] };
      },
      run() {
        const res = stmt.run(...(args as never[]));
        return { success: true, meta: { changes: Number(res.changes) } };
      },
    };
  };
  return {
    prepare(sql: string) {
      return makePrepared(sql);
    },
  };
}

test("ensureSchema initializes all required tables, columns, indexes, and recruitment seeds on an empty DB", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    const db = wrapSqlite(sqlite);
    await ensureSchema(db);

    const tables = (
      sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
    ).map((r) => r.name);

    for (const required of [
      "attempts",
      "sessions",
      "surveys",
      "submissions",
      "club_attendance",
      "club_audit",
      "club_choices",
      "club_members",
      "club_notices",
      "club_questions",
      "club_teams",
      "club_roster",
      "club_runs",
      "club_visibility",
      "club_accounts",
      "club_sessions",
      "club_recoveries",
      "club_content_editors",
      "club_admins",
      "club_mcm_enrollment",
      "club_candidate_slots",
      "club_projects",
      "club_competition_entries",
      "club_competition_teams",
      "club_competition_rosters",
      "club_competition_choices",
      "club_recruitment_knowledge",
      "club_recruitment_contacts",
      "club_recruitment_document",
    ]) {
      assert.ok(tables.includes(required), `Missing table ${required}`);
    }

    const contacts = (
      sqlite.prepare("SELECT id FROM club_recruitment_contacts ORDER BY id").all() as Array<{ id: string }>
    ).map((r) => r.id);
    assert.deepEqual(contacts, ["group", "official", "president", "treasury"]);

    const knowledge = (
      sqlite.prepare("SELECT id FROM club_recruitment_knowledge ORDER BY id").all() as Array<{ id: string }>
    ).map((r) => r.id);
    assert.deepEqual(knowledge, ["contacts", "directions", "fee", "joining", "website"]);

    const doc = sqlite.prepare("SELECT id, version FROM club_recruitment_document WHERE id=1").get() as
      | { id: number; version: number }
      | undefined;
    assert.equal(doc?.id, 1);
    assert.equal(doc?.version, 0);

    // Public notices query that previously failed with no such table: club_notices
    const notices = sqlite
      .prepare(
        "SELECT n.*, (SELECT COUNT(*) FROM club_attendance WHERE notice_id=n.id) AS participants FROM club_notices n WHERE status='published' ORDER BY created_at DESC LIMIT 100",
      )
      .all();
    assert.deepEqual(notices, []);
  } finally {
    sqlite.close();
  }
});

test("ensureSchema is idempotent and does not re-seed deleted recruitment rows on subsequent cold starts", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    await ensureSchema(wrapSqlite(sqlite));
    sqlite.prepare("DELETE FROM club_recruitment_knowledge WHERE id='fee'").run();
    sqlite.prepare("DELETE FROM club_recruitment_contacts WHERE id='group'").run();

    // New wrapper instance simulates a cold-start isolate against the same persisted DB
    await ensureSchema(wrapSqlite(sqlite));

    const fee = sqlite.prepare("SELECT id FROM club_recruitment_knowledge WHERE id='fee'").get();
    const group = sqlite.prepare("SELECT id FROM club_recruitment_contacts WHERE id='group'").get();
    assert.equal(fee, undefined);
    assert.equal(group, undefined);
  } finally {
    sqlite.close();
  }
});

test("ensureSchema upgrades legacy partial schemas without dropping existing rows", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec(`
      CREATE TABLE club_notices (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        kind TEXT NOT NULL,
        event_at TEXT,
        location TEXT,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      INSERT INTO club_notices(id,title,content,kind,status,created_at)
      VALUES ('n1','Legacy Notice','Body','activity','published','2026-01-01T00:00:00Z');
      CREATE TABLE club_members (
        id TEXT PRIMARY KEY NOT NULL,
        profile TEXT NOT NULL,
        report TEXT,
        assessment_id TEXT,
        team_id TEXT,
        status TEXT DEFAULT 'active' NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE club_projects (
        id TEXT PRIMARY KEY NOT NULL,
        member_id TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    await ensureSchema(wrapSqlite(sqlite));

    const notice = sqlite.prepare("SELECT id, title, photo FROM club_notices WHERE id='n1'").get() as
      | { id: string; title: string; photo: string | null }
      | undefined;
    assert.equal(notice?.title, "Legacy Notice");
    assert.equal(notice?.photo, null);

    const projectCols = (
      sqlite.prepare("PRAGMA table_info(club_projects)").all() as Array<{ name: string }>
    ).map((r) => r.name);
    for (const col of ["track", "stage", "looking_for", "tech_stack", "is_public", "updated_at"]) {
      assert.ok(projectCols.includes(col), `Missing upgraded column club_projects.${col}`);
    }
  } finally {
    sqlite.close();
  }
});
