export type Vec3 = { x: number; y: number; z: number };
export type ProjectedPoint = { x: number; y: number; z: number; visible: boolean };

export type GlobeLine = {
  id: string;
  kind: "meridian" | "parallel";
  frontPath: string;
  backPath: string;
  accent: boolean;
};

export type BeaconId = "mcm" | "projects" | "recruitment";

export type OrbitTransitionOptions = {
  orbitAngleOffsetDeg?: number;
  prismPhaseOffset?: number;
  focusBeacon?: { id: BeaconId; progress: number } | null;
};

export type OrbitGeometry = {
  outerBackPath: string;
  outerFrontPath: string;
  innerBackPath: string;
  innerFrontPath: string;
  prismSegments: { color: string; path: string }[];
  prismPoint: { x: number; y: number };
  prismAngleDeg: number;
  beacons: { id: BeaconId; x: number; y: number }[];
};

const DEG = Math.PI / 180;

export const PRISM_COLORS = [
  "#E52521",
  "#F58220",
  "#FCD116",
  "#18A957",
  "#6C3CE9",
] as const;

export function rotatePoint(
  p: Vec3,
  yawRad: number,
  pitchRad: number,
  rollRad = 0,
): Vec3 {
  // Rotate around Y (yaw)
  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);
  const x1 = p.x * cy + p.z * sy;
  const z1 = -p.x * sy + p.z * cy;
  const y1 = p.y;

  // Rotate around X (pitch)
  const cp = Math.cos(pitchRad);
  const sp = Math.sin(pitchRad);
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;
  const x2 = x1;

  // Rotate around Z (roll)
  if (rollRad === 0) return { x: x2, y: y2, z: z2 };
  const cr = Math.cos(rollRad);
  const sr = Math.sin(rollRad);
  return {
    x: x2 * cr - y2 * sr,
    y: x2 * sr + y2 * cr,
    z: z2,
  };
}

export function projectPoint(
  p: Vec3,
  cx: number,
  cy: number,
  radius: number,
): ProjectedPoint {
  const perspective = 1 / (1 - p.z * 0.16);
  return {
    x: Number((cx + p.x * radius * perspective).toFixed(2)),
    y: Number((cy + p.y * radius * perspective).toFixed(2)),
    z: Number(p.z.toFixed(4)),
    visible: p.z >= -0.02,
  };
}

function buildSplitPaths(points: ProjectedPoint[]): { frontPath: string; backPath: string } {
  const front: string[] = [];
  const back: string[] = [];
  let inFront = false;
  let inBack = false;

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (pt.visible) {
      front.push(`${inFront ? "L" : "M"}${pt.x} ${pt.y}`);
      inFront = true;
      inBack = false;
    } else {
      back.push(`${inBack ? "L" : "M"}${pt.x} ${pt.y}`);
      inBack = true;
      inFront = false;
    }
  }

  return {
    frontPath: front.join(" "),
    backPath: back.join(" "),
  };
}

export function buildGlobeLines(
  cx: number,
  cy: number,
  radius: number,
  yawRad: number,
  pitchRad: number,
  rollRadOffset = 0,
): GlobeLine[] {
  const lines: GlobeLine[] = [];
  const rollRad = -14 * DEG + rollRadOffset;

  // 10 meridians spaced every 18 deg
  for (let m = 0; m < 10; m++) {
    const lon = (m * 18) * DEG;
    const pts: ProjectedPoint[] = [];
    const steps = 64;
    for (let s = 0; s <= steps; s++) {
      const lat = -Math.PI / 2 + (s / steps) * Math.PI * 2;
      const raw: Vec3 = {
        x: Math.cos(lat) * Math.sin(lon),
        y: Math.sin(lat),
        z: Math.cos(lat) * Math.cos(lon),
      };
      pts.push(projectPoint(rotatePoint(raw, yawRad, pitchRad, rollRad), cx, cy, radius));
    }
    const { frontPath, backPath } = buildSplitPaths(pts);
    lines.push({
      id: `m-${m}`,
      kind: "meridian",
      frontPath,
      backPath,
      accent: m % 2 === 0,
    });
  }

  // 7 latitude parallels
  const latitudes = [-62, -42, -22, 0, 22, 42, 62];
  for (const deg of latitudes) {
    const lat = deg * DEG;
    const r = Math.cos(lat);
    const y = Math.sin(lat);
    const pts: ProjectedPoint[] = [];
    const steps = 64;
    for (let s = 0; s <= steps; s++) {
      const lon = (s / steps) * Math.PI * 2;
      const raw: Vec3 = {
        x: r * Math.sin(lon),
        y,
        z: r * Math.cos(lon),
      };
      pts.push(projectPoint(rotatePoint(raw, yawRad, pitchRad, rollRad), cx, cy, radius));
    }
    const { frontPath, backPath } = buildSplitPaths(pts);
    lines.push({
      id: `p-${deg}`,
      kind: "parallel",
      frontPath,
      backPath,
      accent: deg === 0 || Math.abs(deg) === 42,
    });
  }

  return lines;
}

export function buildOrbitGeometry(
  cx: number,
  cy: number,
  radius: number,
  tiltOffsetX = 0,
  tiltOffsetY = 0,
  options?: OrbitTransitionOptions,
): OrbitGeometry {
  const rxOuter = radius * 1.56;
  const ryOuter = radius * 0.48;
  const rxInner = radius * 1.49;
  const ryInner = radius * 0.43;
  const orbitAngleOffsetDeg = options?.orbitAngleOffsetDeg ?? 0;
  const prismPhaseOffset = options?.prismPhaseOffset ?? 0;
  const angleRad = (-26 + tiltOffsetY * 4 + orbitAngleOffsetDeg) * DEG;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const sampleEllipse = (rx: number, ry: number, t: number) => {
    const ex = Math.cos(t) * rx;
    const ey = Math.sin(t) * ry;
    const x = cx + ex * cosA - ey * sinA + tiltOffsetX * 5;
    const y = cy + ex * sinA + ey * cosA + tiltOffsetY * 3;
    // Lower half of ellipse (sin(t) >= 0) passes in FRONT of the globe
    return {
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      front: Math.sin(t) >= -0.05,
    };
  };

  const splitOrbit = (rx: number, ry: number) => {
    const steps = 120;
    const front: string[] = [];
    const back: string[] = [];
    let inF = false;
    let inB = false;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const pt = sampleEllipse(rx, ry, t);
      if (pt.front) {
        front.push(`${inF ? "L" : "M"}${pt.x} ${pt.y}`);
        inF = true;
        inB = false;
      } else {
        back.push(`${inB ? "L" : "M"}${pt.x} ${pt.y}`);
        inB = true;
        inF = false;
      }
    }
    return { frontPath: front.join(" "), backPath: back.join(" ") };
  };

  const outer = splitOrbit(rxOuter, ryOuter);
  const inner = splitOrbit(rxInner, ryInner);

  // Jewel-like 5-color optical prism dispersion along the front orbital arc
  const prismStart = 2.34 + prismPhaseOffset;
  const prismSpan = 0.52;
  const segSpan = prismSpan / PRISM_COLORS.length;
  const prismSegments = PRISM_COLORS.map((color, idx) => {
    const t0 = prismStart + idx * segSpan;
    const t1 = t0 + segSpan + 0.015;
    const pts: string[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = t0 + (k / 8) * (t1 - t0);
      const pt = sampleEllipse((rxOuter + rxInner) / 2, (ryOuter + ryInner) / 2, t);
      pts.push(`${k === 0 ? "M" : "L"}${pt.x} ${pt.y}`);
    }
    return { color, path: pts.join(" ") };
  });

  const prismAnchor = sampleEllipse(
    (rxOuter + rxInner) / 2,
    (ryOuter + ryInner) / 2,
    prismStart,
  );
  const prismAngleDeg = Number((-10 + orbitAngleOffsetDeg * 0.8 + prismPhaseOffset * 28).toFixed(2));

  // Interactive beacon anchors positioned gracefully around the globe/orbit
  const rawBeacons: { id: BeaconId; x: number; y: number }[] = [
    { id: "mcm", ...sampleEllipse(radius * 0.92, radius * 0.92, -2.22) },
    { id: "projects", ...sampleEllipse(radius * 0.96, radius * 0.96, -0.78) },
    { id: "recruitment", ...sampleEllipse(radius * 0.98, radius * 0.98, 0.72) },
  ].map(({ id, x, y }) => ({ id, x, y }));

  const focus = options?.focusBeacon;
  const beacons = rawBeacons.map((beacon) => {
    if (!focus || focus.id !== beacon.id || focus.progress <= 0) {
      return beacon;
    }
    const p = Math.max(0, Math.min(1, focus.progress));
    // Smooth spherical arc bringing the selected destination pin all the way to the front optical pole (cx, cy)
    const dx = cx - beacon.x;
    const dy = cy - beacon.y;
    const dist = Math.hypot(dx, dy) || 1;
    const perpX = -dy / dist;
    const perpY = dx / dist;
    const arcDirection = beacon.id === "mcm" ? 1 : -1;
    const sphericalBow = Math.sin(p * Math.PI) * 14 * arcDirection;
    return {
      id: beacon.id,
      x: Number((beacon.x + dx * p + perpX * sphericalBow).toFixed(2)),
      y: Number((beacon.y + dy * p + perpY * sphericalBow).toFixed(2)),
    };
  });

  return {
    outerBackPath: outer.backPath,
    outerFrontPath: outer.frontPath,
    innerBackPath: inner.backPath,
    innerFrontPath: inner.frontPath,
    prismSegments,
    prismPoint: { x: prismAnchor.x, y: prismAnchor.y },
    prismAngleDeg,
    beacons,
  };
}

export function formatShortEditorialDate(iso?: string | null): { code: string; label: string } {
  if (!iso) return { code: "动态", label: "社团公告" };
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { code: "动态", label: "社团公告" };
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return {
    code: `${month}.${day}`,
    label: `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`,
  };
}
