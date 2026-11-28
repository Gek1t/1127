import test from "node:test";
import assert from "node:assert/strict";
import {
  PRISM_COLORS,
  buildGlobeLines,
  buildOrbitGeometry,
  formatShortEditorialDate,
  projectPoint,
  rotatePoint,
} from "./orbital-math";

test("rotatePoint preserves vector length under 3D rotation", () => {
  const rotated = rotatePoint({ x: 0.6, y: 0.8, z: 0 }, 0.7, 0.4, -0.24);
  const magnitude = Math.hypot(rotated.x, rotated.y, rotated.z);
  assert.ok(Math.abs(magnitude - 1) < 1e-9);
});

test("projectPoint flags front hemisphere as visible and back hemisphere as hidden", () => {
  const front = projectPoint({ x: 0, y: 0, z: 0.8 }, 260, 200, 120);
  const back = projectPoint({ x: 0, y: 0, z: -0.8 }, 260, 200, 120);
  assert.equal(front.visible, true);
  assert.equal(back.visible, false);
});

test("buildGlobeLines generates 10 meridians and 7 parallels with valid SVG paths", () => {
  const lines = buildGlobeLines(260, 200, 125, 0.35, 0.25);
  assert.equal(lines.length, 17);
  const meridians = lines.filter((line) => line.kind === "meridian");
  const parallels = lines.filter((line) => line.kind === "parallel");
  assert.equal(meridians.length, 10);
  assert.equal(parallels.length, 7);
  assert.ok(lines.every((line) => line.frontPath.length > 0 || line.backPath.length > 0));
});

test("buildOrbitGeometry generates 5 Logo prism segments and 3 club beacons", () => {
  const orbit = buildOrbitGeometry(260, 200, 125, 0.2, -0.1);
  assert.equal(orbit.prismSegments.length, PRISM_COLORS.length);
  assert.equal(orbit.beacons.length, 3);
  assert.deepEqual(
    orbit.beacons.map((b) => b.id),
    ["mcm", "projects", "recruitment"],
  );
  assert.ok(orbit.outerFrontPath.startsWith("M"));
  assert.ok(orbit.outerBackPath.startsWith("M"));
  assert.ok(orbit.prismSegments.every((seg) => seg.path.startsWith("M")));
});

test("formatShortEditorialDate formats ISO timestamps and handles missing dates safely", () => {
  const valid = formatShortEditorialDate("2026-12-12T10:00:00+08:00");
  assert.equal(valid.code, "12.12");
  const missing = formatShortEditorialDate(null);
  assert.equal(missing.code, "动态");
});

test("buildOrbitGeometry shifts prism and arcs focused beacon to optical center (cx, cy)", () => {
  const rest = buildOrbitGeometry(282, 196, 128, 0, 0);
  const mid = buildOrbitGeometry(282, 196, 128, 0, 0, {
    focusBeacon: { id: "projects", progress: 0.5 },
  });
  const locked = buildOrbitGeometry(282, 196, 128, 0, 0, {
    orbitAngleOffsetDeg: 8,
    prismPhaseOffset: -0.9,
    focusBeacon: { id: "projects", progress: 1 },
  });

  assert.notEqual(locked.prismPoint.x, rest.prismPoint.x);
  assert.notEqual(locked.prismAngleDeg, rest.prismAngleDeg);

  const restProj = rest.beacons.find((b) => b.id === "projects")!;
  const midProj = mid.beacons.find((b) => b.id === "projects")!;
  const lockedProj = locked.beacons.find((b) => b.id === "projects")!;
  const restDist = Math.hypot(restProj.x - 282, restProj.y - 196);
  const midDist = Math.hypot(midProj.x - 282, midProj.y - 196);
  const lockedDist = Math.hypot(lockedProj.x - 282, lockedProj.y - 196);

  assert.ok(midDist < restDist);
  assert.ok(lockedDist < 0.05);
});

test("buildGlobeLines responds to rollRadOffset for 3D precession", () => {
  const base = buildGlobeLines(282, 196, 128, 0.4, 0.24, 0);
  const rolled = buildGlobeLines(282, 196, 128, 0.4, 0.24, 0.14);
  assert.notEqual(base[0].frontPath, rolled[0].frontPath);
});

