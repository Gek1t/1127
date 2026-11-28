import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMonthCalendarCells,
  getSessionByIso,
  getStageById,
  MCM_SESSIONS,
  MCM_STAGES,
} from "./mcm-schedule";

test("Dec 2026 starts on Tuesday (1 leading empty cell) with 4 highlighted cobalt sessions", () => {
  const cells = buildMonthCalendarCells(2026, 12);
  assert.equal(cells[0].day, null);
  assert.equal(cells[1].day, 1);
  assert.equal(cells.length, 32); // 1 empty + 31 days

  const sessionDays = cells.filter((c) => c.session !== null).map((c) => c.day);
  assert.deepEqual(sessionDays, [12, 13, 26, 27]);
  for (const c of cells.filter((c) => c.session !== null)) {
    assert.equal(c.session?.stageId, "dec-models");
  }
});

test("Jan 2027 starts on Friday (4 leading empty cells) with 4 highlighted obsidian sessions", () => {
  const cells = buildMonthCalendarCells(2027, 1);
  assert.deepEqual(
    cells.slice(0, 4).map((c) => c.day),
    [null, null, null, null]
  );
  assert.equal(cells[4].day, 1);
  assert.equal(cells.length, 35); // 4 empty + 31 days

  const sessionDays = cells.filter((c) => c.session !== null).map((c) => c.day);
  assert.deepEqual(sessionDays, [9, 10, 23, 24]);
  for (const c of cells.filter((c) => c.session !== null)) {
    assert.equal(c.session?.stageId, "jan-modelic");
  }
});

test("stage and session lookup helpers resolve accurately", () => {
  assert.equal(MCM_SESSIONS.length, 8);
  assert.equal(MCM_STAGES.reduce((acc, s) => acc + s.hours, 0), 20);
  assert.equal(getStageById("jan-modelic").month, 1);
  assert.equal(getSessionByIso("2026-12-26")?.stageId, "dec-models");
  assert.equal(getSessionByIso("2027-01-09")?.stageId, "jan-modelic");
  assert.equal(getSessionByIso("2099-01-01"), null);
});
