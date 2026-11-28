import test from "node:test";
import assert from "node:assert/strict";
import {
  computeOpeningParallax,
  computeScrollProgress,
  evaluateBidirectionalReveal,
} from "./scroll-choreography";

test("computeScrollProgress clamps cleanly between 0 and 1", () => {
  assert.equal(computeScrollProgress(0, 2000, 900), 0);
  assert.equal(computeScrollProgress(-100, 2000, 900), 0);
  assert.equal(computeScrollProgress(550, 2000, 900), 0.5);
  assert.equal(computeScrollProgress(1100, 2000, 900), 1);
  assert.equal(computeScrollProgress(1800, 2000, 900), 1);
  assert.equal(computeScrollProgress(200, 800, 900), 0);
});

test("computeOpeningParallax returns neutral values at top or when reducedMotion is true", () => {
  assert.deepEqual(computeOpeningParallax(0, 460, false), {
    progress: 0,
    stageOpacity: 1,
    stageScale: 1,
    copyShiftY: 0,
    visualShiftY: 0,
    glowShiftY: 0,
  });

  assert.deepEqual(computeOpeningParallax(300, 460, true), {
    progress: 0,
    stageOpacity: 1,
    stageScale: 1,
    copyShiftY: 0,
    visualShiftY: 0,
    glowShiftY: 0,
  });
});

test("computeOpeningParallax smoothly recedes stage scale, opacity, and depth layers on scroll", () => {
  const mid = computeOpeningParallax(230, 460, false);
  assert.equal(mid.progress, 0.5);
  assert.ok(mid.stageOpacity < 1 && mid.stageOpacity > 0.42);
  assert.ok(mid.stageScale < 1 && mid.stageScale > 0.964);
  assert.ok(mid.copyShiftY < 0);
  assert.ok(mid.visualShiftY < mid.copyShiftY);
  assert.ok(mid.glowShiftY > 0);

  const end = computeOpeningParallax(900, 460, false);
  assert.equal(end.progress, 1);
  assert.equal(end.stageOpacity, 0.42);
  assert.equal(end.stageScale, 0.964);
  assert.equal(end.copyShiftY, -22);
  assert.equal(end.visualShiftY, -34);
  assert.equal(end.glowShiftY, 44);
});

test("evaluateBidirectionalReveal handles scroll-down reveal, off-screen top reset, and scroll-up re-reveal", () => {
  const vh = 900;

  // Below viewport initially -> stays hidden, primed for upward glide
  assert.deepEqual(evaluateBidirectionalReveal(1100, 1400, vh, false), {
    action: "reset",
    edge: "below",
  });

  // Enters viewport while scrolling down -> reveals
  assert.deepEqual(evaluateBidirectionalReveal(820, 1120, vh, false), {
    action: "reveal",
  });

  // Already revealed inside viewport -> keeps state
  assert.deepEqual(evaluateBidirectionalReveal(300, 600, vh, true), {
    action: "keep",
  });

  // Still touching top edge inside hysteresis buffer -> never flickers
  assert.deepEqual(evaluateBidirectionalReveal(-320, -10, vh, true), {
    action: "keep",
  });

  // Completely past top beyond buffer -> silently resets primed for downward glide
  assert.deepEqual(evaluateBidirectionalReveal(-360, -40, vh, true), {
    action: "reset",
    edge: "above",
  });

  // User scrolls back UP and element re-enters from top -> re-reveals!
  assert.deepEqual(evaluateBidirectionalReveal(-260, 60, vh, false), {
    action: "reveal",
  });

  // User scrolls further UP until element exits completely below viewport -> resets to below
  assert.deepEqual(evaluateBidirectionalReveal(940, 1240, vh, true), {
    action: "reset",
    edge: "below",
  });
});
