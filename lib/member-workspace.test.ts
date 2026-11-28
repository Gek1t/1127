import test from "node:test";
import assert from "node:assert/strict";
import {
  computeWorkspaceSteps,
  formatMemberMeta,
  getTeamStatusMeta,
} from "./member-workspace";

test("computeWorkspaceSteps marks step 01 current when profile is missing", () => {
  const res = computeWorkspaceSteps({
    hasProfile: false,
    hasReport: false,
    hasTeam: false,
    teamApproved: false,
  });

  assert.equal(res.completedCount, 0);
  assert.equal(res.activeStepId, "profile");
  assert.deepEqual(
    res.steps.map((s) => s.state),
    ["current", "upcoming", "upcoming", "upcoming"],
  );
});

test("computeWorkspaceSteps marks steps 01-02 done and 03 current after assessment", () => {
  const res = computeWorkspaceSteps({
    hasProfile: true,
    hasReport: true,
    hasTeam: false,
    teamApproved: false,
  });

  assert.equal(res.completedCount, 2);
  assert.equal(res.activeStepId, "matching");
  assert.deepEqual(
    res.steps.map((s) => [s.index, s.state]),
    [
      ["01", "done"],
      ["02", "done"],
      ["03", "current"],
      ["04", "upcoming"],
    ],
  );
});

test("computeWorkspaceSteps marks all 4 steps done when team is approved", () => {
  const res = computeWorkspaceSteps({
    hasProfile: true,
    hasReport: true,
    hasTeam: true,
    teamApproved: true,
  });

  assert.equal(res.completedCount, 4);
  assert.equal(res.activeStepId, null);
  assert.ok(res.steps.every((s) => s.state === "done"));
});

test("formatMemberMeta strips empty values and deduplicates cleanly", () => {
  assert.deepEqual(
    formatMemberMeta({
      major: " 物联网工程 ",
      grade: "大二",
      campus: "",
      hours: "每周 4–8 小时",
    }),
    ["物联网工程", "大二", "每周 4–8 小时"],
  );
  assert.deepEqual(formatMemberMeta(null), []);
});

test("getTeamStatusMeta maps known and unknown statuses cleanly", () => {
  assert.equal(getTeamStatusMeta("proposed").label, "等待三人逐一确认");
  assert.equal(getTeamStatusMeta("pending").tone, "pending");
  assert.equal(getTeamStatusMeta("approved").label, "主办方已审核通过");
  assert.equal(getTeamStatusMeta(undefined).tone, "neutral");
});
