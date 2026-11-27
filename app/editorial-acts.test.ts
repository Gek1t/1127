import test from "node:test";
import assert from "node:assert/strict";
import {
  CLUB_TERRITORIES,
  CLOSING_FAQS,
  EDITORIAL_COORDINATES,
  MCM_FLOW_STEPS,
  MCM_SPECTRUM_DIMENSIONS,
  clampChapterIndex,
  getMcmDimensionById,
  resolveMemberDestination,
  shouldActivateClosingTheater,
} from "./editorial-acts";

test("5-Act editorial architecture maintains strict non-redundant section counts", () => {
  assert.equal(EDITORIAL_COORDINATES.length, 3);
  assert.equal(CLUB_TERRITORIES.length, 3);
  assert.equal(MCM_SPECTRUM_DIMENSIONS.length, 5);
  assert.equal(MCM_FLOW_STEPS.length, 3);
  assert.equal(CLOSING_FAQS.length, 4);
});

test("clampChapterIndex bounds active chapter safely", () => {
  assert.equal(clampChapterIndex(-2, 3), 0);
  assert.equal(clampChapterIndex(1, 3), 1);
  assert.equal(clampChapterIndex(8, 3), 2);
  assert.equal(clampChapterIndex(0, 0), 0);
});

test("getMcmDimensionById returns matching dimension and falls back cleanly", () => {
  const spatial = getMcmDimensionById("spatial");
  assert.equal(spatial.num, "04");
  assert.equal(spatial.name, "空间想象");

  const fallback = getMcmDimensionById("non-existent");
  assert.equal(fallback.id, MCM_SPECTRUM_DIMENSIONS[0].id);
});

test("resolveMemberDestination maps authentication state accurately", () => {
  assert.equal(resolveMemberDestination({ mustChange: true, profile: {} }), "password");
  assert.equal(resolveMemberDestination({ authenticated: true, profile: { id: 1 } }), "member");
  assert.equal(resolveMemberDestination({ authenticated: true }), "join");
  assert.equal(resolveMemberDestination({}), "login");
});

test("CLOSING_FAQS excludes redundant MCM entry and keeps valid follow-up prompts", () => {
  const ids = CLOSING_FAQS.map((item) => item.id);
  assert.equal(ids.includes("faq-mcm"), false);
  for (const faq of CLOSING_FAQS) {
    assert.ok(faq.question.length > 6);
    assert.ok(faq.answer.length > 20);
    assert.ok(faq.followUpPrompt.length > 6);
  }
});

test("shouldActivateClosingTheater activates for closing invitation and stays dark to page bottom", () => {
  const vh = 1000;
  // Still reading FAQ high above closing invitation -> stays daylight
  assert.equal(shouldActivateClosingTheater(780, vh, 900, false), false);
  // Closing invitation rises into focus (500px) -> dims into Obsidian finale
  assert.equal(shouldActivateClosingTheater(500, vh, 360, false), true);
  // Slight scroll back up inside hysteresis buffer (630px) -> remains dark without flicker
  assert.equal(shouldActivateClosingTheater(630, vh, 490, true), true);
  // Scrolls clearly back up into FAQ (760px) -> smoothly returns to daylight
  assert.equal(shouldActivateClosingTheater(760, vh, 620, true), false);
  // Near very bottom of document on short viewports -> stays dark through footer
  assert.equal(shouldActivateClosingTheater(600, vh, 40, false), true);
});
