import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ensureSchema, type SchemaDatabase } from "./ensure-schema";
import {
  buildDeveloperProfile,
  DEVELOPER_USERNAME,
  ensureDeveloperAccount,
} from "./seed-developer-account";
import { checkCredentials } from "../app/club-account-store";
import { validateProfile } from "../app/club-domain";
import { isAccountAdmin } from "./request-security";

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

test("buildDeveloperProfile satisfies validateProfile schema rules", () => {
  const profile = buildDeveloperProfile();
  assert.doesNotThrow(() => validateProfile(profile));
  assert.equal(profile.matchConsent, false);
  assert.equal(profile.privacyConsent, true);
});

test("ensureSchema provisions developer admin test account with PBKDF2 hash, member profile, and full admin rights", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    const db = wrapSqlite(sqlite);
    await ensureSchema(db);

    const account = await checkCredentials(db as unknown as D1Database, {
      username: DEVELOPER_USERNAME,
      password: "123456",
    });
    assert.ok(account, "developer / 123456 credentials should authenticate");
    assert.equal(account.must_change, 0);

    const wrong = await checkCredentials(db as unknown as D1Database, {
      username: DEVELOPER_USERNAME,
      password: "wrong-password",
    });
    assert.equal(wrong, null, "wrong password must be rejected");

    const admin = await isAccountAdmin(db as unknown as D1Database, account.id);
    assert.equal(admin, true, "developer must be granted full admin role");

    const editor = sqlite
      .prepare("SELECT account_id FROM club_content_editors WHERE account_id=?")
      .get(account.id) as { account_id: string } | undefined;
    assert.equal(editor?.account_id, account.id);

    const member = sqlite
      .prepare("SELECT status, profile FROM club_members WHERE id=?")
      .get(account.id) as { status: string; profile: string } | undefined;
    assert.equal(member?.status, "active");
    assert.doesNotThrow(() => validateProfile(JSON.parse(member!.profile)));
  } finally {
    sqlite.close();
  }
});

test("ensureDeveloperAccount is idempotent and does not overwrite an updated password hash", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    const db = wrapSqlite(sqlite);
    await ensureSchema(db);

    sqlite
      .prepare("UPDATE club_accounts SET password_hash='custom-rotated-hash' WHERE username=?")
      .run(DEVELOPER_USERNAME);

    await ensureDeveloperAccount(db);

    const row = sqlite
      .prepare("SELECT password_hash FROM club_accounts WHERE username=?")
      .get(DEVELOPER_USERNAME) as { password_hash: string } | undefined;
    assert.equal(row?.password_hash, "custom-rotated-hash");
  } finally {
    sqlite.close();
  }
});
