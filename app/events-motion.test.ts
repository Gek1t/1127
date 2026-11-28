import test from "node:test";
import assert from "node:assert/strict";
import {
  buildEventsFeedTransitionKey,
  computeFanCardDealTransform,
  computeSlidingTabPill,
  getEventRowStaggerMs,
  getFanDealDelayMs,
} from "./events-motion";
import { computeFanCardTransform } from "./events-utils";

test("fan card deal transform gathers cards at center before unfurling to resting arc", () => {
  const restingCenter = computeFanCardTransform(2, 2, 5);
  const dealtCenter = computeFanCardDealTransform(2, 2, 5, true);
  assert.deepEqual(dealtCenter, restingCenter);

  const gatheredCenter = computeFanCardDealTransform(2, 2, 5, false);
  const gatheredWing = computeFanCardDealTransform(4, 2, 5, false);

  assert.equal(gatheredCenter.opacity, 0);
  assert.equal(gatheredWing.opacity, 0);
  assert.equal(gatheredCenter.translateX, 0);
  assert.ok(Math.abs(gatheredWing.translateX) < Math.abs(computeFanCardTransform(4, 2, 5).translateX));
  assert.equal(gatheredWing.zIndex, computeFanCardTransform(4, 2, 5).zIndex);
});

test("fan deal delay staggers center-out only while dealing and is zero during interaction", () => {
  assert.equal(getFanDealDelayMs(0, true), 0);
  assert.equal(getFanDealDelayMs(1, true), 68);
  assert.equal(getFanDealDelayMs(2, true), 136);
  assert.equal(getFanDealDelayMs(5, true), 200);

  assert.equal(getFanDealDelayMs(0, false), 0);
  assert.equal(getFanDealDelayMs(2, false), 0);
});

test("event row stagger cascades smoothly and caps cleanly", () => {
  assert.equal(getEventRowStaggerMs(0), 0);
  assert.equal(getEventRowStaggerMs(2), 90);
  assert.equal(getEventRowStaggerMs(12), 315);
  assert.equal(getEventRowStaggerMs(-2), 0);
});

test("sliding tab pill validates bounds and handles invalid inputs", () => {
  assert.deepEqual(computeSlidingTabPill({ left: 102.4, width: 96.2 }, 640), {
    left: 102.4,
    width: 96.2,
    visible: true,
  });

  assert.deepEqual(computeSlidingTabPill({ left: -8, width: 900 }, 500), {
    left: 0,
    width: 500,
    visible: true,
  });

  assert.deepEqual(computeSlidingTabPill(null, 500), {
    left: 0,
    width: 0,
    visible: false,
  });
});

test("feed transition key normalizes search whitespace and casing", () => {
  const k1 = buildEventsFeedTransitionKey({
    mode: "activity",
    filter: "all",
    competitionCategory: "all",
    search: "  STM32 ",
  });
  const k2 = buildEventsFeedTransitionKey({
    mode: "activity",
    filter: "all",
    competitionCategory: "all",
    search: "stm32",
  });
  const k3 = buildEventsFeedTransitionKey({
    mode: "competition",
    filter: "competition",
    competitionCategory: "ai",
    search: "stm32",
  });

  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});
