import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BEACON_HOVER_TILT,
  BEACON_PORTAL_META,
  BEACON_SLEW_PROFILES,
  GLOBE_TRANSITION_TIMING,
  computeGlobeFocusOffset,
  easeCameraDive,
  easeFocusGlide,
  easeOrbitalSlew,
  easeSmoothDissolve,
  sampleGlobeTransitionFrame,
} from "./editorial-globe-transition";

describe("editorial-globe-transition (fast viewport-normalized Google Earth dive)", () => {
  it("gives each of the 3 globe destinations a distinct 3D rotational trajectory and metadata", () => {
    const mcm = BEACON_SLEW_PROFILES.mcm;
    const projects = BEACON_SLEW_PROFILES.projects;
    const recruitment = BEACON_SLEW_PROFILES.recruitment;

    assert.ok(mcm.yawDelta < -1.8);
    assert.ok(projects.yawDelta > 1.8);
    assert.ok(recruitment.yawDelta > 1.6);

    assert.ok(projects.pitchDelta < 0);
    assert.ok(recruitment.pitchDelta > 0);

    assert.ok(BEACON_HOVER_TILT.mcm.x < 0 && BEACON_HOVER_TILT.mcm.y < 0);
    assert.ok(BEACON_HOVER_TILT.projects.x > 0 && BEACON_HOVER_TILT.projects.y < 0);
    assert.ok(BEACON_HOVER_TILT.recruitment.x > 0 && BEACON_HOVER_TILT.recruitment.y > 0);

    for (const id of ["mcm", "projects", "recruitment"] as const) {
      assert.ok(BEACON_PORTAL_META[id].kicker.length > 0);
      assert.ok(BEACON_PORTAL_META[id].label.length > 0);
    }
  });

  it("eases monotonically with immediate camera dive thrust (zero dead pause)", () => {
    assert.equal(easeOrbitalSlew(0), 0);
    assert.equal(easeOrbitalSlew(1), 1);
    assert.ok(easeOrbitalSlew(0.25) > 0.25);

    assert.equal(easeFocusGlide(0), 0);
    assert.equal(easeFocusGlide(1), 1);
    assert.ok(easeFocusGlide(0.5) > 0.75);

    // Immediate forward thrust at t=0.25, accelerating steep plunge by t=0.8
    assert.equal(easeCameraDive(0), 0);
    assert.equal(easeCameraDive(1), 1);
    assert.ok(easeCameraDive(0.25) > 0.1);
    assert.ok(easeCameraDive(0.8) > 0.65);

    assert.equal(easeSmoothDissolve(0), 0);
    assert.equal(easeSmoothDissolve(1), 1);
    assert.equal(easeSmoothDissolve(0.5), 0.5);
  });

  it("scales engulfScale proportionally for both 1440x900 laptops and 2560x1440 wide monitors", () => {
    const stageRect = { left: 740, top: 200, width: 620, height: 430 };
    const laptopFocus = computeGlobeFocusOffset(stageRect, {
      width: 1440,
      height: 900,
      headerHeight: 76,
    });
    const wide2kFocus = computeGlobeFocusOffset(
      { left: 1320, top: 420, width: 620, height: 430 },
      { width: 2560, height: 1440, headerHeight: 76 },
    );

    assert.equal(laptopFocus.dx, -330);
    assert.ok(laptopFocus.engulfScale >= 8.0 && laptopFocus.engulfScale <= 10.5);
    assert.ok(wide2kFocus.engulfScale > laptopFocus.engulfScale);
    assert.ok(wide2kFocus.engulfScale >= 13.0);

    assert.deepEqual(
      computeGlobeFocusOffset({ left: 0, top: 0, width: 0, height: 0 }, { width: 1440, height: 900 }),
      { dx: 0, dy: 0, engulfScale: 7.5 },
    );
  });

  it("rapidly fills the viewport without lingering as a medium sphere, swaps cleanly at 600ms, and dissolves by 860ms", () => {
    const engulfScale = 12.0;
    const start = sampleGlobeTransitionFrame("projects", 0, { engulfScale });
    const earlyFill = sampleGlobeTransitionFrame("projects", 260, { engulfScale });
    const midDive = sampleGlobeTransitionFrame("projects", 420, { engulfScale });
    const swapFrame = sampleGlobeTransitionFrame("projects", GLOBE_TRANSITION_TIMING.viewSwapMs, {
      engulfScale,
    });
    const midArrival = sampleGlobeTransitionFrame("projects", 730, { engulfScale });
    const end = sampleGlobeTransitionFrame("projects", GLOBE_TRANSITION_TIMING.totalDurationMs, {
      engulfScale,
    });

    // Frame 0: pixel-exact handoff
    assert.equal(start.totalScale, 1);
    assert.equal(start.surfaceWashOpacity, 0);
    assert.equal(start.shouldSwapView, false);

    // By 260ms: already centered, pin locked near pole, AND already scaling decisively (> 1.8x on 2K!)
    assert.ok(earlyFill.centerProgress > 0.95);
    assert.ok(earlyFill.focusPull > 0.95);
    assert.ok(earlyFill.totalScale > 1.8);
    assert.equal(earlyFill.globeLinesOpacity, 1);
    assert.equal(earlyFill.shouldSwapView, false);

    // By 420ms: globe dominates screen (> 3.6x), crisp vector lines, LOD reticle active
    assert.ok(midDive.totalScale > 3.6);
    assert.ok(midDive.strokeCompensation < 0.6);
    assert.ok(midDive.globeLinesOpacity > 0.95);
    assert.ok(midDive.lodOpacity > 0.5);

    // At 600ms swap apex: full engulfScale reached, warm alabaster wash = 1.0, wireframe gone
    assert.equal(swapFrame.shouldSwapView, true);
    assert.ok(Math.abs(swapFrame.totalScale - engulfScale) < 1e-3);
    assert.equal(swapFrame.surfaceWashOpacity, 1);
    assert.equal(swapFrame.globeLinesOpacity, 0);
    assert.equal(swapFrame.isComplete, false);

    // Post-swap arrival (730ms): smooth dissolve into target UI
    assert.equal(midArrival.shouldSwapView, true);
    assert.ok(midArrival.surfaceWashOpacity > 0.1 && midArrival.surfaceWashOpacity < 0.9);

    // Complete (860ms): portal fully cleared
    assert.equal(end.isComplete, true);
    assert.equal(end.surfaceWashOpacity, 0);
    assert.equal(end.reticleOpacity, 0);
    assert.equal(end.backdropOpacity, 0);
  });
});
