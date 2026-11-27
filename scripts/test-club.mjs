import assert from "node:assert/strict";
import { Miniflare } from "miniflare";
import { build } from "esbuild";
import { mkdir, readFile, readdir } from "node:fs/promises";
await mkdir("outputs", { recursive: true });
await build({
  stdin: {
    contents: `import * as club from './app/api/club/[[...path]]/route.ts';import * as survey from './app/api/[[...path]]/route.ts';export default {fetch(r){const h=new URL(r.url).pathname.startsWith('/api/club/')?club:survey;return(h[r.method]||h.GET)(r)}}`,
    resolveDir: process.cwd(),
  },
  outfile: "outputs/test-club.mjs",
  bundle: true,
  format: "esm",
  platform: "browser",
  external: ["cloudflare:workers", "node:net"],
});
const mf = new Miniflare({
  modules: true,
  scriptPath: "outputs/test-club.mjs",
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  d1Databases: ["DB"],
  bindings: { ADMIN_PASSWORD: "test-only-admin-password", MEMBER_AUTH_MODE: "chatgpt" },
  cf: false,
});
const password = "test-only-admin-password";
let adminCookie = "";
async function call(
  path,
  { user, method = "GET", body, admin = false, cookie } = {},
) {
  const res = await mf.dispatchFetch("https://club.test/api/" + path, {
    method,
    headers: {
      ...(user
        ? {
            "oai-authenticated-user-id": user,
            "oai-authenticated-user-email": user + "@test.local",
          }
        : {}),
      ...(admin ? { Cookie: adminCookie } : cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const contentType = res.headers.get("content-type");
  const data = contentType === "image/png" ? await res.arrayBuffer() : await res.json();
  return {
    status: res.status,
    data,
    cookies: res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; "),
  };
}
const makeProfile = (i, patch = {}) => ({
  nickname: "测试昵称" + i,
  realName: "PRIVATE_NAME_" + i,
  studentId: "PRIVATE_STUDENT_" + i,
  wechat: "PRIVATE_CONTACT_" + i,
  email: "member" + i + "@example.test",
  major: ["物联网工程", "计算机科学", "数学", "应用英语"][i % 4],
  college: "物联网学院",
  campus: "TC",
  grade: "大二",
  hours: "每周 4–8 小时",
  slots: ["工作日晚上", "周六白天"],
  roles: [["问题分析", "编程与数据处理", "论文写作与表达"][i % 3]],
  tools: [["Python", "MATLAB", "LaTeX"][i % 3]],
  interests: ["工程与物联网"],
  effort: "认真备赛",
  bio: "希望找到互补的伙伴",
  privacyConsent: true,
  matchConsent: true,
  contactConsent: true,
  ...patch,
});
try {
  const db = await mf.getD1Database("DB");
  for (const file of (await readdir("drizzle"))
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    for (const sql of (await readFile("drizzle/" + file, "utf8")).split(
      "--> statement-breakpoint",
    ))
      if (sql.trim()) await db.prepare(sql).run();
  }
  assert.equal((await call("club/admin/members")).status, 401);
  assert.equal(
    (await call("club/profile", { method: "PUT", body: makeProfile(0) }))
      .status,
    401,
  );
  const login = await call("auth", { method: "POST", body: { password } });
  assert.equal(login.status, 200);
  adminCookie = login.cookies;
  {
    const contest = { title: "测试比赛", content: "组队测试", kind: "competition" };
    assert.equal((await call("club/admin/notices", {
      method: "POST", body: { ...contest, status: "published" }, admin: true,
    })).status, 200);
    const group = Array.from({ length: 10 }, (_, i) => "matching-" + i);
    for (const [i, user] of group.entries()) {
      assert.equal((await call("club/profile", {
        user, method: "PUT", body: makeProfile(i + 50, { matchConsent: false }),
      })).status, 200);
    }
    assert.equal((await call("club/competition-matching/mcm", {
      user: group[0], method: "POST", body: { action: "join", size: 2 },
    })).data.code, "ASSESSMENT_REQUIRED");
    assert.equal((await call("club/projects", { user: group[0] })).status, 403);
    for (const user of group) {
      const { data: run } = await call("club/assessment/start", { user, method: "POST", body: {} });
      const answers = Object.fromEntries(run.questions.map(q => [q.id, 0]));
      assert.equal((await call("club/assessment/submit", {
        user, method: "POST", body: { id: run.id, answers },
      })).status, 200);
    }
    const catalog = (await call("club/competition-matching", { user: group[0] })).data;
    const contestId = catalog.find(item => item.title === contest.title).id;
    const mcmPath = "club/competition-matching/mcm";
    const contestPath = "club/competition-matching/" + contestId;
    const join = (path, user, size) => call(path, { user, method: "POST", body: { action: "join", size } });
    assert.equal((await join(mcmPath, group[0], 4)).status, 400);
    assert.equal((await join(mcmPath, group[0], 2)).data.entry.teamId, null);
    assert.equal((await join(contestPath, group[1], 2)).data.entry.teamId, null);
    assert.equal((await join(mcmPath, group[1], 1)).data.completed, 10);
    const choose = (user, target) => call(mcmPath, { user, method: "POST", body: { action: "choose", target } });
    assert.equal((await choose(group[0], group[1])).data.entry.teamId, null);
    const matched = await choose(group[1], group[0]);
    assert.equal(matched.status, 200);
    const { teamId } = matched.data.entry;
    assert.ok(teamId);
    assert.equal(matched.data.roster.length, 2);
    assert.equal((await call("club/admin/teams", { user: group[0] })).status, 401);
    const pendingResult = (await call("club/admin/teams", { admin: true })).data.find(t => t.id === teamId);
    assert.equal(pendingResult.status, "competition_pending");
    assert.equal(pendingResult.members.length, 2);
    assert.equal(pendingResult.competition_title, "美赛组队");
    assert.ok(matched.data.roster.every(row => !row.wechat && !row.email));
    for (const user of group.slice(0, 2)) {
      assert.equal((await call(mcmPath, { user, method: "POST", body: { action: "confirm", teamId } })).status, 200);
    }
    const confirmedTeam = (await call(mcmPath, { user: group[0] })).data.roster;
    assert.ok(confirmedTeam.every(row => row.confirmed));
    assert.equal(confirmedTeam.find(row => row.isSelf).wechat, null);
    const teammate = confirmedTeam.find(row => !row.isSelf);
    assert.equal(teammate.wechat, makeProfile(51).wechat);
    assert.equal(teammate.email, makeProfile(51).email);
    assert.deepEqual((await call(mcmPath, { user: group[2] })).data.roster, []);
    for (const [index, user] of group.slice(0, 2).entries()) {
      const saveConsent = contactConsent => call("club/profile", {
        user,
        method: "PUT",
        body: makeProfile(index + 50, { matchConsent: false, contactConsent }),
      });
      assert.equal((await saveConsent(false)).status, 200);
      const roster = (await call(mcmPath, { user: group[0] })).data.roster;
      assert.ok(roster.every(row => !row.wechat && !row.email));
      assert.equal((await saveConsent(true)).status, 200);
    }
    const cancelMcm = (user, teamId) => call(mcmPath, { user, method: "POST", body: { action: "cancel", teamId } });
    assert.equal((await call("club/admin/matches", { user: group[0] })).status, 401);
    const dashboard = await call("club/admin/matches", { admin: true });
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.data.entries.find(row => row.memberId === group[0]).status, "confirmed");
    assert.equal(dashboard.data.choices.length, 2);
    assert.ok(dashboard.data.choices.every(choice => choice.mutual));
    assert.equal((await cancelMcm(group[0], "stale")).status, 400);
    assert.equal((await cancelMcm(group[0], teamId)).data.entry, null);
    assert.equal((await call(mcmPath, { user: group[1] })).data.entry.teamId, null);
    assert.equal((await cancelMcm(group[1], null)).data.entry, null);
    const direct = await call(mcmPath, { user: group[0], method: "POST", body: { action: "create", size: 3, name: "可取消的三人队" } });
    assert.equal((await cancelMcm(group[0], direct.data.entry.teamId)).data.entry, null);
    assert.equal((await join(mcmPath, group[0], 1)).data.entry.currentSize, 1);
    for (const candidate of group.slice(1, 7)) {
      assert.equal((await join(mcmPath, candidate, 1)).status, 200);
    }
    const recommended = (await call(mcmPath, { user: group[0] })).data.candidates;
    assert.equal(recommended.length, 4);
    const partner = group.slice(1, 7).find(id => !recommended.some(candidate => candidate.id === id));
    const partnerProfile = makeProfile(group.indexOf(partner) + 50);
    assert.deepEqual((await choose(group[0], partner)).data.mutualMatches, []);
    const mutual = (await choose(partner, group[0])).data;
    assert.equal(mutual.entry.teamId, null);
    assert.deepEqual(mutual.mutualMatches, [{ id: group[0], nickname: makeProfile(50).nickname }]);
    const firstState = (await call(mcmPath, { user: group[0] })).data;
    assert.ok(!firstState.candidates.some(candidate => candidate.id === partner));
    assert.deepEqual(firstState.mutualMatches, [{ id: partner, nickname: partnerProfile.nickname }]);
    assert.deepEqual((await call(contestPath, { user: group[0] })).data.mutualMatches, []);

    const updatedDashboard = (await call("club/admin/matches", { admin: true })).data;
    assert.deepEqual(
      updatedDashboard.recommendations.find(row => row.memberId === group[0]).candidates.map(row => row.id),
      recommended.map(row => row.id),
    );
    const partnerState = (await call(mcmPath, { user: partner })).data;
    const third = group.slice(1, 7).find(id => id !== partner && !partnerState.candidates.some(candidate => candidate.id === id));
    assert.ok(third);
    assert.deepEqual(partnerState.potentialTeammates, []);
    await choose(group[0], third);
    assert.deepEqual((await call(mcmPath, { user: partner })).data.potentialTeammates, []);
    await choose(third, group[0]);
    const eligiblePeer = (await call(mcmPath, { user: partner })).data;
    assert.ok(!eligiblePeer.candidates.some(candidate => candidate.id === third));
    assert.deepEqual(eligiblePeer.potentialTeammates.map(peer => [peer.id, peer.chosen]), [[third, 0]]);
    assert.deepEqual((await call(contestPath, { user: partner })).data.potentialTeammates, []);
    assert.equal((await choose(partner, third)).data.potentialTeammates[0].chosen, 1);
    const trio = (await choose(third, partner)).data;
    assert.ok(trio.entry.teamId);
    assert.equal(trio.roster.length, 3);
    for (const user of [group[0], partner, third]) {
      await call(mcmPath, { user, method: "POST", body: { action: "confirm", teamId: trio.entry.teamId } });
    }
    const teamResult = (await call("club/admin/teams", { admin: true })).data.find(t => t.id === trio.entry.teamId);
    assert.equal(teamResult.status, "competition_confirmed");
    assert.equal(teamResult.members.length, 3);
    assert.equal(teamResult.confirmations.length, 3);
    assert.ok(Object.values(teamResult.memberNames).includes(makeProfile(50).nickname));
    assert.ok(!JSON.stringify(teamResult).includes(makeProfile(50).wechat));
    const named = await call(contestPath, { user: group[0], method: "POST", body: { action: "create", size: 3, name: "测试三人队" } });
    assert.equal(named.data.entry.name, "测试三人队");
    const namedResult = (await call("club/admin/teams", { admin: true })).data.find(t => t.id === named.data.entry.teamId);
    assert.equal(namedResult.name, "测试三人队");
    assert.equal(namedResult.competition_title, contest.title);
    await db.prepare("DELETE FROM club_notices WHERE id=?").bind(contestId).run();
    await db.prepare("DELETE FROM club_members WHERE id LIKE 'matching-%'").run();
  }
  const bank = (await call("club/admin/questions", { admin: true })).data;
  assert.equal(bank.length, 100);
  assert.equal(new Set(bank.map((q) => q.id)).size, 100);
  for (const d of [
    "logic",
    "pattern",
    "information",
    "decomposition",
    "judgement",
  ])
    assert.equal(bank.filter((q) => q.dimension === d).length, 20);
  for (const q of bank) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.correct >= 0 && q.correct <= 3 && q.explanation);
  }
  const forbidden = [
    "PRIVATE_NAME",
    "PRIVATE_CONTACT",
    "PRIVATE_STUDENT",
    '"correct":',
    '"answers":',
    '"analysis":',
    "internalScore",
    "password_hash",
  ];
  const draws = new Set();
  for (let i = 0; i < 8; i++) {
    const user = "member-" + i;
    assert.equal(
      (
        await call("club/profile", {
          user,
          method: "PUT",
          body: makeProfile(i, i === 6 ? { matchConsent: false } : {}),
        })
      ).status,
      200,
    );
    if (i === 0) {
      await db.prepare(
        "INSERT INTO club_runs(id,member_id,snapshot,created_at) VALUES(?,?,?,?)",
      ).bind("run-legacy", user, "[]", "2026-11-06T00:00:00Z").run();
      assert.equal((await call("club/assessment", { user })).data.ready, true);
      const legacy = await call("club/assessment/submit", {
        user, method: "POST", body: { id: "run-legacy", answers: {} },
      });
      assert.equal(legacy.status, 409);
      assert.match(legacy.data.error, /题目已更新/);
    }
    const started = await Promise.all([
      call("club/assessment/start", { user, method: "POST", body: {} }),
      call("club/assessment/start", { user, method: "POST", body: {} }),
    ]);
    assert.equal(started[0].data.id, started[1].data.id);
    const run = started[0].data;
    assert.deepEqual(started[0].data.questions, started[1].data.questions);
    assert.equal(run.questions.length, 10);
    assert.equal(new Set(run.questions.map((q) => q.id)).size, 10);
    draws.add(run.questions.map((q) => q.id).sort().join(","));
    for (const d of ["logic", "pattern", "information", "decomposition", "judgement"])
      assert.equal(run.questions.filter((q) => q.dimension === d).length, 2);
    const matrix = run.questions.find((q) => q.illustratedOptions);
    assert.ok(matrix.illustration);
    const asset = await call(`club/assessment/art/${matrix.id}/0`, { user });
    assert.equal(asset.status, 200);
    assert.deepEqual([...new Uint8Array(asset.data).slice(0, 4)], [137, 80, 78, 71]);
    if (i === 0) {
      const other = bank.find((q) => q.illustratedOptions && !run.questions.some((x) => x.id === q.id));
      assert.equal((await call(`club/assessment/art/${other.id}/stem`, { user })).status, 404);
      assert.equal((await call(`club/assessment/art/${other.id}/stem`, { admin: true })).status, 200);
      assert.equal((await call(`club/assessment/art/${other.id}/stem`)).status, 401);
      const eventId = "12345678-0000-0000-0000-000000000001";
      const visibility = (durationMs, member = user, event = eventId) => call("club/assessment/visibility", {
        user: member, method: "POST", body: { id: run.id, eventId: event, durationMs },
      });
      assert.equal((await visibility(-1)).status, 400);
      assert.equal((await visibility(2200)).status, 200);
      assert.equal((await visibility(null)).status, 200);
      assert.equal((await visibility(5800)).status, 200);
      assert.equal((await visibility(null, user, "12345678-0000-0000-0000-000000000002")).status, 200);
      const record = (await call("club/admin/runs", { admin: true })).data.find((x) => x.id === run.id);
      assert.deepEqual([record.hidden_count, record.hidden_ms, record.hidden_unfinished], [2, 2200, 1]);
      assert.equal((await call("club/admin/runs", { user })).status, 401);
    }
    assert.equal(new Set(run.questions.map((q) => q.dimension)).size, 5);
    for (const f of forbidden)
      assert.ok(!JSON.stringify(run).includes(f), "quiz leaks " + f);
    assert.deepEqual(
      (await call("club/assessment", { user })).data.questions,
      run.questions,
    );
    assert.equal(
      (
        await call("club/assessment/submit", {
          user,
          method: "POST",
          body: { id: run.id, answers: {} },
        })
      ).status,
      400,
    );
    const answers = Object.fromEntries(
      run.questions.map((q) => [q.id, bank.find((x) => x.id === q.id).correct]),
    );
    const results = await Promise.all([
      call("club/assessment/submit", {
        user,
        method: "POST",
        body: { id: run.id, answers },
      }),
      call("club/assessment/submit", {
        user,
        method: "POST",
        body: { id: run.id, answers },
      }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    if (i === 0) {
      await call("club/assessment/visibility", {
        user, method: "POST", body: { id: run.id, eventId: "12345678-0000-0000-0000-000000000003", durationMs: 500 },
      });
      const record = (await call("club/admin/runs", { admin: true })).data.find((x) => x.id === run.id);
      assert.equal(record.hidden_count, 2);
    }
    const me = (await call("club/me", { user })).data;
    assert.ok(me.report.directions.length <= 2);
    assert.ok(!JSON.stringify(me.report).includes("score"));
    assert.equal(
      (await call("club/assessment/start", { user, method: "POST", body: {} }))
        .status,
      409,
    );
  }
  assert.ok(draws.size > 1);
  assert.deepEqual((await call("club/candidates", { user: "member-0" })).data.candidates, []);
  for (let i = 0; i < 8; i++) {
    if (i === 6) continue;
    assert.equal((await call("club/mcm-enrollment", { user: "member-" + i, method: "POST", body: { join: true } })).status, 200);
  }
  assert.equal((await call("club/projects", { user: "member-0", method: "POST", body: { title: "传感器原型", summary: "测试项目登记" } })).status, 201);
  assert.equal((await call("club/projects", { user: "member-0" })).data.length, 1);
  assert.equal((await call("club/projects", { user: "member-1" })).data.length, 0);
  await db.prepare("INSERT INTO surveys(id,title,description,category,status,questions,created_at,updated_at) VALUES('gate-test','测试','','','published','[]','','')").run();
  for (let i = 0; i < 10; i++) {
    const member = i < 8 ? "member-" + i : "gate-member-" + i;
    if (i >= 8) {
      const run = "gate-run-" + i;
      await db.prepare("INSERT INTO club_members(id,profile,report,assessment_id,created_at,updated_at) VALUES(?,?,?,?, '', '')").bind(member,JSON.stringify(makeProfile(i)),JSON.stringify({directions: []}),run).run();
      await db.prepare("INSERT INTO club_runs(id,member_id,snapshot,created_at,status) VALUES(?,?,'[]','','completed')").bind(run,member).run();
    }
    await db.prepare("INSERT INTO submissions(id,survey_id,visitor,answers,created_at,member_id) VALUES(?,'gate-test',?,'{}','',?)").bind(member,member,member).run();
    if (i === 8) {
      const blocked = (await call("club/candidates", { user: "member-0" })).data;
      assert.deepEqual(blocked.candidates, []);
      assert.match(blocked.message, /9\/10/);
    }
  }
  const cs = (await call("club/candidates", { user: "member-0" })).data
    .candidates;
  assert.ok(cs.length <= 4 && cs.length > 0);
  assert.ok(!cs.some((c) => c.id === "member-6"));
  for (const f of forbidden)
    assert.ok(!JSON.stringify(cs).includes(f), "candidates leak " + f);
  async function choice(a, b, v = "interested") {
    return call("club/choice", {
      user: "member-" + a,
      method: "POST",
      body: { target: "member-" + b, choice: v },
    });
  }
  const candidate = cs.find((entry) => entry.id !== "member-1");
  const candidateNumber = Number(candidate.id.split("-").at(-1));
  await choice(0, candidateNumber, "pass");
  const afterPass = (await call("club/candidates?round=2", { user: "member-0" })).data.candidates;
  assert.ok(!afterPass.some((entry) => entry.id === candidate.id));
  assert.ok(afterPass.every((entry) => cs.some((original) => original.id === entry.id)));
  await choice(0, 1);
  await choice(1, 0);
  await choice(1, candidateNumber);
  const reconsidered = (await call("club/candidates", { user: "member-0" })).data.candidates;
  assert.equal(reconsidered.find((entry) => entry.id === candidate.id)?.reconsider, true);
  await db.prepare("DELETE FROM club_choices WHERE source=? OR target=?").bind(candidate.id, candidate.id).run();
  await db.prepare("DELETE FROM club_choices WHERE source=? AND target=?").bind("member-1", "member-0").run();
  await choice(0, 1);
  await choice(1, 0, "learn");
  assert.equal(
    (await call("club/connections", { user: "member-0" })).data.length,
    0,
  );
  await choice(1, 0);
  let connection = (await call("club/connections", { user: "member-0" }))
    .data[0];
  assert.equal(connection.contact, "微信：PRIVATE_CONTACT_1 · 邮箱：member1@example.test");
  assert.ok(!JSON.stringify(connection).includes("PRIVATE_NAME"));
  await call("club/profile", {
    user: "member-1",
    method: "PUT",
    body: makeProfile(1, { contactConsent: false }),
  });
  assert.equal(
    (await call("club/connections", { user: "member-0" })).data[0].contact,
    null,
  );
  await call("club/profile", {
    user: "member-1",
    method: "PUT",
    body: makeProfile(1),
  });
  assert.equal(
    (
      await call("club/team/propose", {
        user: "member-0",
        method: "POST",
        body: { members: ["member-1", "member-2"] },
      })
    ).status,
    400,
  );
  for (const [a, b] of [
    [0, 2],
    [2, 0],
    [1, 2],
    [2, 1],
  ])
    await choice(a, b);
  const proposed = await call("club/team/propose", {
    user: "member-0",
    method: "POST",
    body: { members: ["member-1", "member-2"], name: "测试三人队" },
  });
  assert.equal(proposed.status, 200);
  const teamId = proposed.data.id;
  assert.equal(
    (
      await call("club/admin/teams", {
        admin: true,
        method: "POST",
        body: { id: teamId, action: "approve" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call("club/team/confirm", {
        user: "member-4",
        method: "POST",
        body: { accept: true },
      })
    ).status,
    400,
  );
  const confirms = await Promise.all(
    [0, 1, 2].map((i) =>
      call("club/team/confirm", {
        user: "member-" + i,
        method: "POST",
        body: { accept: true },
      }),
    ),
  );
  assert.ok(confirms.every((r) => r.status === 200));
  assert.equal(
    (await call("club/me", { user: "member-0" })).data.team.status,
    "pending",
  );
  assert.equal(
    (
      await call("club/admin/teams", {
        admin: true,
        method: "POST",
        body: { id: teamId, action: "approve" },
      })
    ).status,
    200,
  );
  assert.equal(
    (await call("club/me", { user: "member-0" })).data.team.status,
    "approved",
  );
  assert.equal(
    (
      await call("club/admin/member", {
        admin: true,
        method: "POST",
        body: { id: "member-0", action: "reset" },
      })
    ).status,
    400,
  );
  const overlap = await call("club/admin/teams", {
    admin: true,
    method: "POST",
    body: {
      action: "propose",
      name: "冲突队伍",
      members: ["member-0", "member-3", "member-4"],
    },
  });
  assert.equal(overlap.status, 400);
  assert.equal((await call("club/me", { user: "member-3" })).data.team, null);
  await call("club/admin/teams", {
    admin: true,
    method: "POST",
    body: { id: teamId, action: "dissolve" },
  });
  assert.equal((await call("club/me", { user: "member-0" })).data.team, null);
  await call("club/admin/member", {
    admin: true,
    method: "POST",
    body: { id: "member-1", action: "archive" },
  });
  assert.ok(
    !(await call("club/connections", { user: "member-0" })).data.some(
      (c) => c.id === "member-1",
    ),
  );
  assert.equal(
    (
      await call("club/admin/member", {
        admin: true,
        method: "POST",
        body: { id: "member-0", action: "reset" },
      })
    ).status,
    200,
  );
  assert.equal((await call("club/me", { user: "member-0" })).data.report, null);
  assert.equal(
    (
      await call("club/assessment/start", {
        user: "member-0",
        method: "POST",
        body: {},
      })
    ).status,
    200,
  );
  const notice = await call("club/admin/notices", {
    admin: true,
    method: "POST",
    body: {
      title: "测试培训",
      content: "测试内容",
      kind: "training",
      status: "published",
      eventAt: "2026-11-20T19:00",
      location: "测试教室",
    },
  });
  assert.equal(notice.status, 200);
  const event = (await call("club/public")).data.notices[0];
  assert.equal(event.event_at, "2026-11-20T11:00:00.000Z");
  await call("club/attendance", {
    user: "member-2",
    method: "POST",
    body: { noticeId: event.id },
  });
  await call("club/attendance", {
    user: "member-2",
    method: "POST",
    body: { noticeId: event.id },
  });
  assert.equal(
    (await call("club/admin/notices", { admin: true })).data[0].participants,
    1,
  );
  const photo = "data:image/png;base64,iVBORw0KGgo=";
  const archive = { title: "活动回顾", content: "现场照片", kind: "archive", status: "published", photo };
  assert.equal((await call("club/admin/notices", { admin: true, method: "POST", body: archive })).status, 200);
  const publishedArchive = (await call("club/public")).data.notices.find((item) => item.kind === "archive");
  assert.equal(publishedArchive.photo, photo);
  assert.equal((await call("club/admin/notices", {
    admin: true, method: "PUT", body: { ...archive, id: publishedArchive.id, kind: "competition", photo: null },
  })).status, 200);
  assert.equal((await call("club/public")).data.notices.find((item) => item.id === publishedArchive.id).photo, null);
  const edited = { ...bank[0], title: bank[0].title + "（修订）" };
  assert.equal(
    (
      await call("club/admin/questions", {
        admin: true,
        method: "PUT",
        body: edited,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await call("club/admin/questions", {
        admin: true,
        method: "PUT",
        body: { ...edited, dimension: "pattern" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call("club/admin/member", {
        admin: true,
        method: "POST",
        body: { id: "member-7", action: "anonymize" },
      })
    ).status,
    200,
  );
  const anon = (await call("club/admin/members", { admin: true })).data.find(
    (m) => m.id === "member-7",
  );
  assert.equal(anon.profile.contact, "已删除");
  assert.equal(anon.report, null);
  const stats = (await call("club/admin/overview", { admin: true })).data;
  assert.equal(stats.attendance, 1);
  assert.ok(stats.members.total > 0);
  console.log(
    "PASS CLUB: 100-question bank, ten unique questions per attempt; stable draws; authorized illustrations; background intervals; answer isolation; concurrent submission deduplication; profile/report privacy; weighted recommendations; consent-gated contacts; three-way confirmation; organizer approval; roster uniqueness and transaction rollback; reset/archive/anonymization; notices; timezone; attendance deduplication.",
  );
} finally {
  await mf.dispose();
}
// Standalone identity mode must ignore forged platform headers.
const standalone = new Miniflare({
  modules: true,
  scriptPath: "outputs/test-club.mjs",
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  d1Databases: ["DB"],
  bindings: { ADMIN_PASSWORD: "test-only-admin-password" },
  cf: false,
});
try {
  const db = await standalone.getD1Database("DB");
  for (const f of (await readdir("drizzle"))
    .filter((f) => f.endsWith(".sql"))
    .sort())
    for (const s of (await readFile("drizzle/" + f, "utf8")).split(
      "--> statement-breakpoint",
    ))
      if (s.trim()) await db.prepare(s).run();
  const req = async (path, body, cookie) => {
    const r = await standalone.dispatchFetch(
      "https://standalone.test/api/" + (path === "auth" ? path : "club/" + path),
      {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          "oai-authenticated-user-id": "forged-id",
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      },
    );
    return {
      status: r.status,
      data: await r.json(),
      cookie: r.headers
        .getSetCookie()
        .map((x) => x.split(";")[0])
        .join("; "),
    };
  };
  assert.equal((await req("me")).data.authenticated, false);
  const identity = { realName: "李三", studentId: "ST12345" };
  const loginInput = { username: "sanli", password: "" };
  assert.equal((await req("account/register", loginInput)).status, 404);
  assert.equal((await req("admin/accounts", identity)).status, 401);
  const admin = await req("auth", { password });
  assert.equal(admin.status, 200);

  await db.prepare("INSERT INTO club_members(id,profile,created_at,updated_at) VALUES(?,?,?,?)")
    .bind("previous-platform-member", JSON.stringify(makeProfile(0, identity)), new Date().toISOString(), new Date().toISOString()).run();
  const created = await req("admin/accounts", identity, admin.cookie);
  assert.equal(created.status, 201);
  assert.equal(created.data.username, "sanli");
  loginInput.password = created.data.initialPassword;
  assert.ok(loginInput.password.length >= 16);
  assert.equal((await req("admin/accounts", identity, admin.cookie)).status, 400);
  const sameName = await req("admin/accounts", { ...identity, studentId: "ST12346" }, admin.cookie);
  assert.equal(sameName.data.username, "sanli2");
  const customIdentity = { ...identity, studentId: "ST12347" };
  assert.equal((await req("admin/accounts", { ...customIdentity, initialPassword: "short" }, admin.cookie)).status, 400);
  const customPassword = "Custom!842";
  const custom = await req("admin/accounts", { ...customIdentity, initialPassword: customPassword }, admin.cookie);
  assert.equal(custom.status, 201);
  assert.equal(custom.data.initialPassword, undefined);
  assert.equal((await req("admin/accounts", { ...customIdentity, initialPassword: "Other!842" }, admin.cookie)).status, 400);
  assert.equal((await req("account/login", { username: custom.data.username, password: customPassword })).status, 200);
  assert.equal((await req("account/login", { username: custom.data.username, password: "Other!842" })).status, 401);
  assert.equal((await req("account/login", { ...loginInput, password: "incorrect-password" })).status, 401);
  const first = await req("account/login", loginInput);
  assert.equal(first.status, 200);
  assert.equal(first.data.mustChange, false);
  assert.equal((await req("me", null, first.cookie)).data.memberId, "previous-platform-member");
  assert.equal((await req("admin/notices", null, first.cookie)).status, 401);
  await db.prepare("INSERT INTO club_content_editors(account_id) VALUES (?)").bind("previous-platform-member").run();
  assert.equal((await req("me", null, first.cookie)).data.contentEditor, true);
  const editorNotice = { title: "编辑员发布", content: "活动回顾", kind: "archive", status: "published" };
  assert.equal((await req("admin/notices", editorNotice, first.cookie)).status, 200);
  assert.equal((await req("admin/notices", { ...editorNotice, kind: "training" }, first.cookie)).status, 403);
  assert.equal((await req("admin/accounts", null, first.cookie)).status, 403);
  assert.equal((await req("admin/notices", null, first.cookie)).data[0].kind, "archive");
  const newPassword = "Abc2!Z";
  assert.equal((await req("account/change-password", {currentPassword: loginInput.password, newPassword}, first.cookie)).status, 200);
  assert.equal((await req("me", null, first.cookie)).data.authenticated, false);
  assert.equal((await req("account/login", loginInput)).status, 401);
  const regular = await req("account/login", { username: "sanli", password: newPassword });
  assert.equal(regular.status, 200);
  const profile = await req("me", null, regular.cookie);
  assert.equal(profile.data.memberId, "previous-platform-member");
  assert.deepEqual(profile.data.identity, identity);

  const recovery = await req("account/recover", { studentId: identity.studentId });
  assert.deepEqual(recovery.data, (await req("account/recover", { studentId: "NONEXISTENT" })).data);
  const accounts = await req("admin/accounts", null, admin.cookie);
  const pending = accounts.data.find((a) => a.username === "sanli");
  assert.ok(pending.requested_at);
  const review = { accountId: pending.id, requestedAt: pending.requested_at };
  assert.equal((await req("admin/recoveries", review)).status, 401);
  const approved = await req("admin/recoveries", review, admin.cookie);
  assert.equal(approved.status, 200);
  assert.equal((await req("admin/recoveries", review, admin.cookie)).status, 400);
  assert.equal((await req("me", null, regular.cookie)).data.authenticated, false);
  assert.equal((await req("account/login", { username: "sanli", password: newPassword })).status, 401);
  const reset = await req("account/login", { ...loginInput, password: approved.data.temporaryPassword });
  assert.equal(reset.status, 200);
  assert.equal(reset.data.mustChange, false);
  console.log("PASS AUTH: admin-only provisioning, sanli and collision suffixes, preserved member identity, optional member password change, private recovery, and session revocation.");
} finally {
  await standalone.dispose();
}
