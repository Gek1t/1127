import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ensureSchema, type SchemaDatabase } from "./ensure-schema";
import {
  DEMO_INCOMING_PEER_ID,
  DEMO_MATCHING_PEERS,
  DEMO_MUTUAL_PEER_ID,
  DEMO_WAITING_PEER_IDS,
  ensureMatchingDemoPool,
} from "./seed-matching-pool";
import { DEVELOPER_ACCOUNT_ID } from "./seed-developer-account";
import { validateProfile } from "../app/club-domain";
import { competitionMatching } from "../app/competition-matching";
import {
  type IncomingSelectionRecord,
  type SelectionRecord,
} from "./competition-matching";

function wrapSqlite(sqlite: DatabaseSync): SchemaDatabase & {
  batch: (stmts: Array<{ run: () => unknown }>) => Promise<unknown[]>;
} {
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
    async batch(stmts: Array<{ run: () => unknown }>) {
      return stmts.map((s) => s.run());
    },
  };
}

test("all DEMO_MATCHING_PEERS satisfy validateProfile schema rules", () => {
  assert.equal(DEMO_MATCHING_PEERS.length, 9);
  for (const peer of DEMO_MATCHING_PEERS) {
    assert.doesNotThrow(() => validateProfile(peer.profile), `Invalid profile for ${peer.id}`);
    assert.equal(peer.profile.contactConsent, true);
    assert.equal(peer.profile.privacyConsent, true);
  }
});

type MatchingTestResult = {
  entry: { currentSize: number | null; teamId: string | null } | null;
  candidates: Array<{ id: string }>;
  selections: SelectionRecord[];
  incomingSelections: IncomingSelectionRecord[];
  completed: number;
};

test("ensureSchema seeds a 10-person matching pool with 1 mutual match revealing contacts, 2 waiting, and 1 incoming", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    const db = wrapSqlite(sqlite);
    await ensureSchema(db);

    const { completed } = sqlite
      .prepare("SELECT COUNT(*) AS completed FROM club_members WHERE status='active' AND report IS NOT NULL")
      .get() as { completed: number };
    assert.equal(completed, 10);

    const state = (await competitionMatching(
      db as unknown as D1Database,
      DEVELOPER_ACCOUNT_ID,
      "mcm",
      "GET",
      async () => ({}),
    )) as MatchingTestResult;

    assert.equal(state.completed, 10);
    assert.equal(state.entry?.currentSize, 1);
    assert.equal(state.candidates.length, 9);
    assert.equal(state.selections.length, 3);
    assert.equal(state.incomingSelections.length, 1);

    // First selection is the approved mutual peer with unlocked WeChat + email
    const approved = state.selections[0];
    assert.equal(approved.id, DEMO_MUTUAL_PEER_ID);
    assert.equal(approved.status, "mutual");
    assert.equal(approved.theySelectedMe, true);
    assert.equal(approved.wechat, "linzhiyao_mcm");
    assert.equal(approved.email, "zhiyao.lin23@student.xjtlu.edu.cn");

    // Waiting selections mask contact info until the peer also selects us
    const waitingIds = state.selections
      .filter((s) => s.status === "waiting")
      .map((s) => s.id)
      .sort();
    assert.deepEqual(waitingIds, [...DEMO_WAITING_PEER_IDS].sort());
    for (const w of state.selections.filter((s) => s.status === "waiting")) {
      assert.equal(w.theySelectedMe, false);
      assert.equal(w.wechat, null);
      assert.equal(w.email, null);
    }

    // Incoming peer ready for live mutual approval
    assert.equal(state.incomingSelections[0].id, DEMO_INCOMING_PEER_ID);

    // Approving incoming peer upgrades them to mutual and reveals contact
    const afterApprove = (await competitionMatching(
      db as unknown as D1Database,
      DEVELOPER_ACCOUNT_ID,
      "mcm",
      "POST",
      async () => ({ action: "choose", target: DEMO_INCOMING_PEER_ID }),
    )) as MatchingTestResult;
    const newlyApproved = afterApprove.selections.find((s) => s.id === DEMO_INCOMING_PEER_ID);
    assert.equal(newlyApproved?.status, "mutual");
    assert.equal(newlyApproved?.wechat, "qinghe_ds");
    assert.equal(newlyApproved?.email, "qinghe.su23@student.xjtlu.edu.cn");
    assert.equal(afterApprove.incomingSelections.length, 0);

    // Withdrawing a waiting choice removes it cleanly and is not overwritten on cold start
    const afterUnchoose = (await competitionMatching(
      db as unknown as D1Database,
      DEVELOPER_ACCOUNT_ID,
      "mcm",
      "POST",
      async () => ({ action: "unchoose", target: DEMO_WAITING_PEER_IDS[0] }),
    )) as MatchingTestResult;
    assert.equal(
      afterUnchoose.selections.some((s) => s.id === DEMO_WAITING_PEER_IDS[0]),
      false,
    );

    await ensureMatchingDemoPool(db);
    const afterReseed = (await competitionMatching(
      db as unknown as D1Database,
      DEVELOPER_ACCOUNT_ID,
      "mcm",
      "GET",
      async () => ({}),
    )) as MatchingTestResult;
    assert.equal(
      afterReseed.selections.some((s) => s.id === DEMO_WAITING_PEER_IDS[0]),
      false,
    );
  } finally {
    sqlite.close();
  }
});
