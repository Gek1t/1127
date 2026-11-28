import test from "node:test";
import assert from "node:assert/strict";
import {
  TEAM_SIZE_OPTIONS,
  classifySelectionStatus,
  computePoolProgress,
  isMcmCompetition,
  paginateCandidates,
  resolveMatchingStage,
  resolveTransitionDirection,
  shouldRevealSelectionContact,
  shouldShowSizeSelector,
  sortSelectionRecords,
  summarizeSelectionLedger,
  type IncomingSelectionRecord,
  type SelectionRecord,
} from "./competition-matching";

test("TEAM_SIZE_OPTIONS defines sizes 1, 2, 3 in editorial sequence", () => {
  assert.deepEqual(
    TEAM_SIZE_OPTIONS.map((o) => [o.size, o.index]),
    [
      [1, "01"],
      [2, "02"],
      [3, "03"],
    ],
  );
});

test("computePoolProgress clamps negative counts and reports locked caption below threshold", () => {
  const p0 = computePoolProgress(-3, 10);
  assert.equal(p0.completed, 0);
  assert.equal(p0.percent, 0);
  assert.equal(p0.unlocked, false);
  assert.equal(p0.paddedCompleted, "00");

  const p1 = computePoolProgress(1, 10);
  assert.equal(p1.percent, 10);
  assert.equal(p1.paddedCompleted, "01");
  assert.equal(p1.paddedThreshold, "10");
  assert.equal(p1.caption, "已有 1/10 人完成逻辑测评，满 10 人开放互选。");
});

test("computePoolProgress marks pool unlocked at and above threshold", () => {
  const p10 = computePoolProgress(10, 10);
  assert.equal(p10.unlocked, true);
  assert.equal(p10.percent, 100);

  const p14 = computePoolProgress(14, 10);
  assert.equal(p14.unlocked, true);
  assert.equal(p14.percent, 100);
  assert.match(p14.caption, /已有 14 人/);
});

test("paginateCandidates clamps out-of-range group indices cleanly", () => {
  const items = ["a", "b", "c", "d", "e"];
  const g0 = paginateCandidates(items, 0, 2);
  assert.equal(g0.groupCount, 3);
  assert.deepEqual(g0.visibleItems, ["a", "b"]);

  const gLast = paginateCandidates(items, 99, 2);
  assert.equal(gLast.safeGroup, 2);
  assert.deepEqual(gLast.visibleItems, ["e"]);

  const empty = paginateCandidates([], 2, 2);
  assert.equal(empty.groupCount, 0);
  assert.deepEqual(empty.visibleItems, []);
});

test("isMcmCompetition detects mcm id and Chinese/English titles", () => {
  assert.equal(isMcmCompetition("美赛组队"), true);
  assert.equal(isMcmCompetition("2027 MCM/ICM"), true);
  assert.equal(isMcmCompetition("嵌入式大赛", "mcm"), true);
  assert.equal(isMcmCompetition("智能硬件挑战赛", "hw"), false);
});

test("resolveMatchingStage lands on catalog first when authenticated without selected competition", () => {
  assert.equal(
    resolveMatchingStage({ authenticated: false, competition: "", hasTeam: false }),
    "auth",
  );
  assert.equal(
    resolveMatchingStage({ authenticated: true, competition: "", hasTeam: false }),
    "catalog",
  );
  assert.equal(
    resolveMatchingStage({ authenticated: true, competition: "mcm", hasTeam: false }),
    "setup",
  );
  assert.equal(
    resolveMatchingStage({ authenticated: true, competition: "mcm", hasTeam: true }),
    "team",
  );
});

test("resolveTransitionDirection distinguishes initial enter, forward drill-in, and backward return", () => {
  assert.equal(resolveTransitionDirection(null, "catalog"), "enter");
  assert.equal(resolveTransitionDirection("catalog", "catalog"), "enter");
  assert.equal(resolveTransitionDirection("catalog", "setup"), "forward");
  assert.equal(resolveTransitionDirection("setup", "team"), "forward");
  assert.equal(resolveTransitionDirection("setup", "catalog"), "backward");
  assert.equal(resolveTransitionDirection("team", "catalog"), "backward");
  assert.equal(resolveTransitionDirection("team", "setup"), "backward");
});

test("classifySelectionStatus distinguishes mutual, waiting, incoming, and none", () => {
  assert.equal(classifySelectionStatus(true, true), "mutual");
  assert.equal(classifySelectionStatus(true, false), "waiting");
  assert.equal(classifySelectionStatus(false, true), "incoming");
  assert.equal(classifySelectionStatus(false, false), "none");
});

test("shouldRevealSelectionContact requires mutual approval, both consents, and active statuses", () => {
  assert.equal(
    shouldRevealSelectionContact({
      mutual: true,
      viewerConsent: true,
      peerConsent: true,
      viewerActive: true,
      peerActive: true,
    }),
    true,
  );
  assert.equal(
    shouldRevealSelectionContact({
      mutual: false,
      viewerConsent: true,
      peerConsent: true,
      viewerActive: true,
      peerActive: true,
    }),
    false,
  );
  assert.equal(
    shouldRevealSelectionContact({
      mutual: true,
      viewerConsent: true,
      peerConsent: false,
      viewerActive: true,
      peerActive: true,
    }),
    false,
  );
  assert.equal(
    shouldRevealSelectionContact({
      mutual: true,
      viewerConsent: true,
      peerConsent: true,
      viewerActive: true,
      peerActive: false,
    }),
    false,
  );
});

test("sortSelectionRecords and summarizeSelectionLedger place mutual approvals first with accurate counts", () => {
  const raw: SelectionRecord[] = [
    {
      id: "p2",
      nickname: "陈叙白",
      size: 1,
      campus: "TC",
      major: "物联网工程",
      roles: ["问题分析"],
      directions: ["问题拆解"],
      theySelectedMe: false,
      status: "waiting",
      wechat: null,
      email: null,
      contactShared: false,
    },
    {
      id: "p1",
      nickname: "林知遥",
      size: 1,
      campus: "SIP",
      major: "应用数学",
      roles: ["模型构建"],
      directions: ["信息提取"],
      theySelectedMe: true,
      status: "mutual",
      wechat: "linzhiyao_mcm",
      email: "zhiyao.lin23@student.xjtlu.edu.cn",
      contactShared: true,
    },
    {
      id: "p3",
      nickname: "周明轩",
      size: 1,
      campus: "SIP",
      major: "金融数学",
      roles: ["论文写作与表达"],
      directions: ["综合判断"],
      theySelectedMe: false,
      status: "waiting",
      wechat: null,
      email: null,
      contactShared: false,
    },
  ];
  const incoming: IncomingSelectionRecord[] = [
    {
      id: "p4",
      nickname: "苏清禾",
      size: 1,
      campus: "TC",
      major: "数据科学与大数据技术",
      roles: ["编程与数据处理"],
      directions: ["模式识别"],
    },
  ];

  const sorted = sortSelectionRecords(raw);
  assert.equal(sorted[0].id, "p1");
  assert.equal(sorted[0].status, "mutual");

  const summary = summarizeSelectionLedger(sorted, incoming);
  assert.deepEqual(summary, {
    totalSelected: 3,
    mutualCount: 1,
    waitingCount: 2,
    incomingCount: 1,
    approvedContactsCount: 1,
  });
});

test("shouldShowSizeSelector hides redundant STEP 01 cards inside active unlocked pool unless editing", () => {
  // Active unlocked 1-person pool -> hide redundant selector
  assert.equal(
    shouldShowSizeSelector({ entrySize: 1, selectedSize: 1, poolUnlocked: true, editingSize: false }),
    false,
  );
  // Active unlocked 2-person pool -> hide redundant selector
  assert.equal(
    shouldShowSizeSelector({ entrySize: 2, selectedSize: 2, poolUnlocked: true, editingSize: false }),
    false,
  );
  // User explicitly clicks "修改人数" -> show selector
  assert.equal(
    shouldShowSizeSelector({ entrySize: 1, selectedSize: 1, poolUnlocked: true, editingSize: true }),
    true,
  );
  // Not enrolled yet -> show selector
  assert.equal(
    shouldShowSizeSelector({ entrySize: null, selectedSize: 1, poolUnlocked: true, editingSize: false }),
    true,
  );
  // Pool locked (<10) -> show selector
  assert.equal(
    shouldShowSizeSelector({ entrySize: 1, selectedSize: 1, poolUnlocked: false, editingSize: false }),
    true,
  );
  // 3-person direct registration -> show selector
  assert.equal(
    shouldShowSizeSelector({ entrySize: 3, selectedSize: 3, poolUnlocked: true, editingSize: false }),
    true,
  );
});



