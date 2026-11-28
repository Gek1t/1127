import test from "node:test";
import assert from "node:assert/strict";
import {
  TEAM_SIZE_OPTIONS,
  computePoolProgress,
  isMcmCompetition,
  paginateCandidates,
  resolveMatchingStage,
  resolveTransitionDirection,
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

