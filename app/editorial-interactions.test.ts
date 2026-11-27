import test from "node:test";
import assert from "node:assert/strict";
import {
  CLUB_PROGRAMS,
  CLUB_STORY_RAIL,
  CLUB_FAQS,
  filterClubPrograms,
  toggleFilterValue,
  countActiveFilters,
  toggleSavedProgramId,
  clampRailIndex,
} from "./editorial-interactions";

test("filterClubPrograms returns all programs when filters are empty", () => {
  const result = filterClubPrograms(CLUB_PROGRAMS, {
    tracks: [],
    levels: [],
    statuses: [],
  });
  assert.equal(result.length, CLUB_PROGRAMS.length);
});

test("filterClubPrograms intersects track, level, and status filters accurately", () => {
  const beginner = filterClubPrograms(CLUB_PROGRAMS, {
    tracks: [],
    levels: ["beginner"],
    statuses: [],
  });
  assert.equal(beginner.length, 2);
  assert.ok(beginner.every((p) => p.level === "beginner"));

  const mcmTeaming = filterClubPrograms(CLUB_PROGRAMS, {
    tracks: ["mcm"],
    levels: [],
    statuses: ["teaming"],
  });
  assert.equal(mcmTeaming.length, 1);
  assert.equal(mcmTeaming[0].code, "IOT 201");
});

test("toggleFilterValue adds missing values and removes existing values", () => {
  const added = toggleFilterValue(["hardware"], "ai");
  assert.deepEqual(added, ["hardware", "ai"]);
  const removed = toggleFilterValue(added, "hardware");
  assert.deepEqual(removed, ["ai"]);
});

test("countActiveFilters sums all selected filter groups", () => {
  assert.equal(
    countActiveFilters({
      tracks: ["hardware", "ai"],
      levels: ["beginner"],
      statuses: ["open"],
    }),
    4,
  );
});

test("toggleSavedProgramId toggles saved items idempotently", () => {
  const once = toggleSavedProgramId([], "embedded-hardware");
  assert.deepEqual(once, ["embedded-hardware"]);
  const twice = toggleSavedProgramId(once, "embedded-hardware");
  assert.deepEqual(twice, []);
});

test("clampRailIndex bounds story rail navigation safely", () => {
  assert.equal(clampRailIndex(-2, CLUB_STORY_RAIL.length), 0);
  assert.equal(clampRailIndex(99, CLUB_STORY_RAIL.length), CLUB_STORY_RAIL.length - 1);
  assert.equal(clampRailIndex(2, CLUB_STORY_RAIL.length), 2);
  assert.equal(clampRailIndex(1, 0), 0);
});

test("CLUB_FAQS contains non-empty questions, answers, and bot follow-up prompts", () => {
  assert.ok(CLUB_FAQS.length >= 4);
  for (const faq of CLUB_FAQS) {
    assert.ok(faq.question.length > 5);
    assert.ok(faq.answer.length > 20);
    assert.ok(faq.followUpPrompt.length > 5);
  }
});
