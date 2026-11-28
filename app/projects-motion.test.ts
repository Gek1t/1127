import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWallTransitionKey,
  computeSlidingTabGeometry,
  getInauguralStepDelayMs,
  getProjectCardStaggerMs,
  getTrackArcDrawDelayMs,
  getTrackEntranceDelayMs,
} from "./projects-motion";

test("track plate entrance and arc draw delays cascade monotonically", () => {
  const d0 = getTrackEntranceDelayMs(0);
  const d1 = getTrackEntranceDelayMs(1);
  const d2 = getTrackEntranceDelayMs(2);

  assert.equal(d0, 280);
  assert.equal(d1, 365);
  assert.equal(d2, 450);
  assert.ok(d0 < d1 && d1 < d2);

  assert.equal(getTrackArcDrawDelayMs(0), d0 + 120);
  assert.equal(getTrackEntranceDelayMs(-3), 280);
  assert.equal(getTrackEntranceDelayMs(Number.NaN), 280);
});

test("project card stagger caps cleanly for long lists", () => {
  assert.equal(getProjectCardStaggerMs(0), 0);
  assert.equal(getProjectCardStaggerMs(1), 55);
  assert.equal(getProjectCardStaggerMs(4), 220);
  assert.equal(getProjectCardStaggerMs(10), 320);
  assert.equal(getProjectCardStaggerMs(10, 200), 200);
  assert.equal(getProjectCardStaggerMs(-1), 0);
});

test("inaugural step stagger delays increment smoothly", () => {
  assert.deepEqual(
    [0, 1, 2].map((i) => getInauguralStepDelayMs(i)),
    [110, 195, 280],
  );
});

test("sliding tab geometry computes relative offset and handles invalid rects", () => {
  const valid = computeSlidingTabGeometry(
    { left: 164.5, width: 88.25 },
    { left: 100, width: 360 },
  );
  assert.deepEqual(valid, { left: 64.5, width: 88.25, visible: true });

  // Clamps negative offset to 0 and caps width to container width
  const clamped = computeSlidingTabGeometry(
    { left: 90, width: 500 },
    { left: 100, width: 320 },
  );
  assert.deepEqual(clamped, { left: 0, width: 320, visible: true });

  // Zero or null rects return hidden indicator
  assert.deepEqual(computeSlidingTabGeometry(null, { left: 0, width: 300 }), {
    left: 0,
    width: 0,
    visible: false,
  });
  assert.deepEqual(
    computeSlidingTabGeometry({ left: 10, width: 0 }, { left: 0, width: 300 }),
    { left: 0, width: 0, visible: false },
  );
});

test("wall transition key normalizes query whitespace and case", () => {
  const a = buildWallTransitionKey({
    track: "hardware",
    stage: "recruiting",
    role: "all",
    scope: "all",
    query: "  ESP32  ",
  });
  const b = buildWallTransitionKey({
    track: "hardware",
    stage: "recruiting",
    role: "all",
    scope: "all",
    query: "esp32",
  });
  const c = buildWallTransitionKey({
    track: "ai-iot",
    stage: "recruiting",
    role: "all",
    scope: "all",
    query: "esp32",
  });

  assert.equal(a, b);
  assert.notEqual(a, c);
});
