import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  GLOBE_CRUISE_YAW_RAD_PER_SEC,
  GLOBE_IGNITION_PEAK_YAW_RAD_PER_SEC,
  HOME_INTRO_TIMING,
  computeGlobeDockOffset,
  computeIgnitionYawVelocity,
  resolveHomeIntroPhase,
  selectHomeIntroMode,
} from "./editorial-intro-motion";

describe("editorial-intro-motion", () => {
  it("centers a right-hand desktop globe in the viewport with generous safe scale", () => {
    const offset = computeGlobeDockOffset(
      { left: 740, top: 180, width: 560, height: 390 },
      { width: 1440, height: 900, headerHeight: 76 },
    );

    // Stage center X = 1020 -> target X = 720 => dx = -300
    assert.equal(offset.dx, -300);
    // Target Y = 76 + (824 * 0.47) = 463.28, Stage center Y = 375 => dy ~= +88
    assert.ok(offset.dy >= 80 && offset.dy <= 96, `unexpected dy: ${offset.dy}`);
    assert.equal(offset.scale, 1.16);
  });

  it("keeps mobile globe horizontally centered without overflow scale", () => {
    const offset = computeGlobeDockOffset(
      { left: 20, top: 440, width: 350, height: 244 },
      { width: 390, height: 844, headerHeight: 76 },
    );

    assert.equal(offset.dx, 0);
    assert.ok(offset.scale <= 1.0 && offset.scale >= 0.88);
    assert.ok(offset.dy < 0);
  });

  it("handles degenerate zero rectangles safely", () => {
    const offset = computeGlobeDockOffset(
      { left: 0, top: 0, width: 0, height: 0 },
      { width: 1440, height: 900 },
    );
    assert.deepEqual(offset, { dx: 0, dy: 0, scale: 1 });
  });

  it("decelerates ignition yaw velocity smoothly from peak spin down to gallery cruise", () => {
    const vStart = computeIgnitionYawVelocity(0);
    const vMid = computeIgnitionYawVelocity(HOME_INTRO_TIMING.igniteDurationMs);
    const vEnd = computeIgnitionYawVelocity(HOME_INTRO_TIMING.totalDurationMs);

    assert.equal(vStart, GLOBE_IGNITION_PEAK_YAW_RAD_PER_SEC);
    assert.ok(vMid < vStart && vMid > GLOBE_CRUISE_YAW_RAD_PER_SEC);
    assert.equal(vEnd, GLOBE_CRUISE_YAW_RAD_PER_SEC);
  });

  it("resolves intro phases deterministically and honors reduced-motion or scroll abort", () => {
    assert.equal(
      resolveHomeIntroPhase(0, { reducedMotion: false, aborted: false }),
      "igniting",
    );
    assert.equal(
      resolveHomeIntroPhase(HOME_INTRO_TIMING.igniteDurationMs + 50, {
        reducedMotion: false,
        aborted: false,
      }),
      "docking",
    );
    assert.equal(
      resolveHomeIntroPhase(HOME_INTRO_TIMING.totalDurationMs + 10, {
        reducedMotion: false,
        aborted: false,
      }),
      "settled",
    );
    assert.equal(
      resolveHomeIntroPhase(120, { reducedMotion: true, aborted: false }),
      "settled",
    );
    assert.equal(
      resolveHomeIntroPhase(120, { reducedMotion: false, aborted: true }),
      "settled",
    );
  });

  it("selects full intro on first visit, quick reveal on SPA return, and skip when scrolled or reduced-motion", () => {
    assert.equal(
      selectHomeIntroMode({
        reducedMotion: false,
        initialScrollY: 0,
        hasPlayedFullIntro: false,
      }),
      "full",
    );
    assert.equal(
      selectHomeIntroMode({
        reducedMotion: false,
        initialScrollY: 0,
        hasPlayedFullIntro: true,
      }),
      "quick",
    );
    assert.equal(
      selectHomeIntroMode({
        reducedMotion: true,
        initialScrollY: 0,
        hasPlayedFullIntro: false,
      }),
      "skip",
    );
    assert.equal(
      selectHomeIntroMode({
        reducedMotion: false,
        initialScrollY: 180,
        hasPlayedFullIntro: false,
      }),
      "skip",
    );
  });
});
