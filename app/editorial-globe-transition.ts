import type { BeaconId } from "./orbital-math";
import type { RectBox, ViewportSize } from "./editorial-intro-motion";

export type GlobePortalMeta = {
  kicker: string;
  label: string;
  detail: string;
  highlight: string;
};

export const BEACON_PORTAL_META: Record<BeaconId, GlobePortalMeta> = {
  mcm: {
    kicker: "MCM / ICM 2027",
    label: "美赛 2027 组队",
    detail: "思维测评 · 互补匹配",
    highlight: "五维思维光谱互补匹配，双向确认后解锁联系",
  },
  projects: {
    kicker: "PROTOTYPE LAB",
    label: "学生项目组",
    detail: "嵌入式 · AI · 自主选题",
    highlight: "嵌入式硬件与 AI 自主立项，跨专业一起造出原型",
  },
  recruitment: {
    kicker: "JOIN & FAQ",
    label: "招新问答",
    detail: "入会指引 · 招新助手",
    highlight: "全校零门槛随时加入，招新助手 24 小时在线答疑",
  },
};

export type GlobeSlewProfile = {
  /** Total 3D yaw sweep in radians during the Google Earth turn & dive. */
  yawDelta: number;
  /** Pitch shift in radians so the sphere tilts toward the selected portal's hemisphere. */
  pitchDelta: number;
  /** Subtle roll precession in radians for tactile spherical depth. */
  rollDelta: number;
  /** Orbital ring tilt shift in degrees. */
  orbitAngleDeltaDeg: number;
  /** Phase travel of the optical prism & spectrum along the front orbital arc (radians). */
  prismPhaseDelta: number;
};

export const GLOBE_TRANSITION_TIMING = {
  /** Snappy center-and-lock phase overlapping with immediate forward camera zoom. */
  rotateLockMs: 280,
  /** Camera begins zooming in immediately on click so the globe rapidly fills the screen with zero lingering mid-size hold. */
  diveStartMs: 0,
  /** Peak of continuous zoom-in where the destination page swaps seamlessly underneath the optical surface wash. */
  viewSwapMs: 600,
  /** End of post-swap arrival dissolve as the destination interface emerges forward (~0.86s total). */
  totalDurationMs: 860,
} as const;

/** Subtle magnetic tilt applied when hovering or focusing one of the three portal labels. */
export const BEACON_HOVER_TILT: Record<BeaconId, { x: number; y: number }> = {
  mcm: { x: -0.58, y: -0.45 },
  projects: { x: 0.62, y: -0.42 },
  recruitment: { x: 0.56, y: 0.52 },
};

/**
 * Distinct 3D rotational trajectories for each of the three globe destinations:
 * - mcm (upper-left): sweeps decisively counter-clockwise & tilts up
 * - projects (upper-right): sweeps decisively clockwise & tilts up with broad prism sweep
 * - recruitment (lower-right): sweeps clockwise & tilts gently down toward the southern arc
 */
export const BEACON_SLEW_PROFILES: Record<BeaconId, GlobeSlewProfile> = {
  mcm: {
    yawDelta: -2.25,
    pitchDelta: -0.28,
    rollDelta: -0.14,
    orbitAngleDeltaDeg: -9.5,
    prismPhaseDelta: -0.92,
  },
  projects: {
    yawDelta: 2.35,
    pitchDelta: -0.26,
    rollDelta: 0.14,
    orbitAngleDeltaDeg: 9.5,
    prismPhaseDelta: -1.24,
  },
  recruitment: {
    yawDelta: 2.02,
    pitchDelta: 0.34,
    rollDelta: 0.1,
    orbitAngleDeltaDeg: 7.0,
    prismPhaseDelta: -1.04,
  },
};

export type GlobeFocusOffset = {
  dx: number;
  dy: number;
  /** Viewport-normalized total scale required for the 3D sphere to engulf the entire screen cleanly on any monitor size. */
  engulfScale: number;
};

export type GlobeTransitionFrame = {
  progress: number;
  /** 0 -> 1 brisk glide from homepage hero slot to exact optical center below header. */
  centerProgress: number;
  /** 0 -> 1 continuous 3D rotational momentum carrying cleanly into the dive. */
  spinProgress: number;
  /** 0 -> 1 spherical arc bringing the selected cobalt pin to dead-center (cx, cy). */
  focusPull: number;
  /** 0 -> 1 immediate, accelerating camera plunge into the locked-on pin. */
  diveProgress: number;
  /** 0 -> 1 post-swap arrival dissolve revealing the destination interface. */
  arrivalProgress: number;
  yawOffset: number;
  pitchOffset: number;
  rollOffset: number;
  orbitAngleOffsetDeg: number;
  prismPhaseOffset: number;
  /** Viewport-normalized optical scale (1.0 -> engulfScale, rapidly filling the screen with zero mid-size pause). */
  totalScale: number;
  /** Inverse-power stroke compensator keeping SVG meridians razor-sharp up to 12x+ zoom. */
  strokeCompensation: number;
  /** Level-of-Detail (LOD) optical landing crosshairs fading in inside the target pin as camera descends. */
  lodOpacity: number;
  /** Opacity of the zooming 3D wireframe globe (stays crisp while sweeping across edges, feathers at surface). */
  globeLinesOpacity: number;
  /** Atmospheric optical targeting ring rotation & opacity. */
  slewRingAngleDeg: number;
  slewRingOpacity: number;
  /** Expanding concentric portal ring around the target pin during zoom-in & handoff. */
  reticleScale: number;
  reticleOpacity: number;
  /** Subtle ambient focus veil behind the zooming globe (clears after swap). */
  backdropOpacity: number;
  /** Warm alabaster (#F7F6F2) surface wash blooming to 1.0 at viewSwapMs, then dissolving 1.0 -> 0. */
  surfaceWashOpacity: number;
  /** True once elapsedMs >= viewSwapMs (safe seamless moment to swap underlying page view). */
  shouldSwapView: boolean;
  /** True once elapsedMs >= totalDurationMs (portal overlay can unmount cleanly). */
  isComplete: boolean;
};

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Brisk-launch, smooth-carry angular momentum curve for 3D spherical rotation.
 */
export function easeOrbitalSlew(t: number): number {
  const x = clamp01(t);
  const smoothInOut = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const briskOut = 1 - Math.pow(1 - x, 3.6);
  return smoothInOut * 0.45 + briskOut * 0.55;
}

/**
 * Snappy ease-out curve for centering the globe and locking the target pin onto the optical pole.
 */
export function easeFocusGlide(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3.4);
}

/**
 * Immediate-thrust exponential camera dive curve: starts zooming visibly right away (no dead pause)
 * and accelerates smoothly into the surface so the globe rapidly fills even 2K/4K viewports.
 */
export function easeCameraDive(t: number): number {
  const x = clamp01(t);
  return 0.28 * x + 0.72 * Math.pow(x, 2.05);
}

export function easeSmoothDissolve(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Pure FLIP geometry helper: computes the GPU offset (dx, dy) to center the globe below the
 * sticky header and calculates a viewport-normalized engulfScale so the globe fills and engulfs
 * the entire screen equally fast on 1440x900 laptops and 2560x1440+ monitors.
 */
export function computeGlobeFocusOffset(
  stageRect: RectBox,
  viewport: ViewportSize,
): GlobeFocusOffset {
  if (
    stageRect.width <= 0 ||
    stageRect.height <= 0 ||
    viewport.width <= 0 ||
    viewport.height <= 0
  ) {
    return { dx: 0, dy: 0, engulfScale: 7.5 };
  }

  const headerHeight = viewport.headerHeight ?? 76;
  const usableHeight = Math.max(320, viewport.height - headerHeight);

  const stageCenterX = stageRect.left + stageRect.width * 0.5;
  const stageCenterY = stageRect.top + stageRect.height * 0.5;

  const targetCenterX = viewport.width * 0.5;
  const targetCenterY = headerHeight + usableHeight * 0.48;

  // Inner sphere diameter is (256 / 392) of stageRect.height
  const sphereDiameter = Math.max(120, stageRect.height * (256 / 392));
  const viewportDiagonal = Math.hypot(viewport.width, usableHeight);
  const engulfScale = Number(
    Math.max(6.8, Math.min(14.5, (viewportDiagonal * 1.48) / sphereDiameter)).toFixed(3),
  );

  const rawDx = targetCenterX - stageCenterX;
  const rawDy = targetCenterY - stageCenterY;
  const maxAbsDx = viewport.width * 0.48;
  const maxAbsDy = usableHeight * 0.44;

  return {
    dx: Math.round(Math.max(-maxAbsDx, Math.min(maxAbsDx, rawDx))),
    dy: Math.round(Math.max(-maxAbsDy, Math.min(maxAbsDy, rawDy))),
    engulfScale,
  };
}

/**
 * Pure deterministic frame sampler for the fast, continuous Google Earth spatial dive:
 *   0 -> 280ms: Snappy center + 3D turn + target pin lock WHILE camera is already zooming in rapidly.
 *   280 -> 600ms: Full-screen meridian rush & exponential dive straight into the target pin,
 *                 blooming into warm alabaster (#F7F6F2) at 600ms for a zero-seam page swap.
 *   600 -> 860ms: Destination interface emerges forward as the warm alabaster wash dissolves.
 */
export function sampleGlobeTransitionFrame(
  target: BeaconId,
  elapsedMs: number,
  options: {
    engulfScale?: number;
    rotateLockMs?: number;
    diveStartMs?: number;
    viewSwapMs?: number;
    totalDurationMs?: number;
  } = {},
): GlobeTransitionFrame {
  const rotateLockMs = Math.max(1, options.rotateLockMs ?? GLOBE_TRANSITION_TIMING.rotateLockMs);
  const diveStartMs = Math.max(0, options.diveStartMs ?? GLOBE_TRANSITION_TIMING.diveStartMs);
  const viewSwapMs = Math.max(
    diveStartMs + 1,
    options.viewSwapMs ?? GLOBE_TRANSITION_TIMING.viewSwapMs,
  );
  const totalDurationMs = Math.max(
    viewSwapMs + 1,
    options.totalDurationMs ?? GLOBE_TRANSITION_TIMING.totalDurationMs,
  );
  const engulfScale = Math.max(4, options.engulfScale ?? 8.5);

  const profile = BEACON_SLEW_PROFILES[target];
  const progress = clamp01(elapsedMs / totalDurationMs);

  // Fast, fluid glide to exact optical center (completes in ~240ms while already zooming in)
  const centerProgress = easeFocusGlide(clamp01(elapsedMs / (rotateLockMs * 0.86)));

  // Continuous 3D spherical rotation carrying momentum cleanly through the dive
  const spinProgress = easeOrbitalSlew(clamp01(elapsedMs / (viewSwapMs * 0.94)));

  // Selected cobalt pin sweeps rapidly along a curved spherical arc to dead-center (cx, cy)
  const focusPull = easeFocusGlide(clamp01(elapsedMs / rotateLockMs));

  // Immediate exponential zoom-in: rapidly fills screen so globe never lingers as a medium floating ball
  const diveRaw = clamp01((elapsedMs - diveStartMs) / (viewSwapMs - diveStartMs));
  const diveProgress = easeCameraDive(diveRaw);
  const totalScale = Number(Math.pow(engulfScale, diveProgress).toFixed(4));
  const strokeCompensation = Number((1 / Math.pow(totalScale, 0.56)).toFixed(4));

  // Level-of-Detail (LOD) landing crosshairs appear cleanly mid-dive as camera closes in on target pin
  const lodIn = easeFocusGlide(clamp01((diveRaw - 0.18) / 0.32));
  const lodOut = easeSmoothDissolve(clamp01((diveRaw - 0.72) / 0.28));
  const lodOpacity = elapsedMs >= viewSwapMs ? 0 : Number((lodIn * (1 - lodOut)).toFixed(4));

  // Post-swap arrival dissolve (600ms -> 860ms)
  const arrivalRaw = clamp01((elapsedMs - viewSwapMs) / (totalDurationMs - viewSwapMs));
  const arrivalProgress = easeSmoothDissolve(arrivalRaw);

  // Keep wireframe crisp while rushing across the screen, feathering smoothly into surface wash
  const linesFade = easeSmoothDissolve(clamp01((diveRaw - 0.72) / 0.28));
  const globeLinesOpacity =
    elapsedMs >= viewSwapMs ? 0 : Number((1 - linesFade).toFixed(4));

  // Outer calibration ring turns briefly and clears quickly as camera surges past it
  const ringIn = clamp01(elapsedMs / 95);
  const ringOut = easeSmoothDissolve(clamp01((diveRaw - 0.28) / 0.34));
  const slewRingOpacity =
    elapsedMs >= viewSwapMs
      ? 0
      : Number((ringIn * 0.48 * (1 - ringOut)).toFixed(3));
  const slewRingDirection = profile.yawDelta >= 0 ? 1 : -1;
  const slewRingAngleDeg = Number((slewRingDirection * 96 * spinProgress).toFixed(2));

  // Subtle concentric horizon ring expanding outward through the portal swap
  const reticleScale = Number(
    (1.15 + diveProgress * 5.6 + arrivalProgress * 1.6).toFixed(3),
  );
  const reticleOpacity = Number(
    (
      clamp01(elapsedMs / 110) *
      (elapsedMs < viewSwapMs
        ? 0.72 * (1 - easeSmoothDissolve(clamp01((diveRaw - 0.74) / 0.26)) * 0.52)
        : 0.36 * (1 - arrivalProgress))
    ).toFixed(3),
  );

  // Soft depth-of-field atmospheric veil behind the zooming globe
  const backdropOpacity =
    elapsedMs >= viewSwapMs
      ? 0
      : Number(clamp01(elapsedMs / 160).toFixed(4));

  // Warm alabaster surface wash (#F7F6F2): blooms smoothly right at the end of the dive, then dissolves 1 -> 0
  const washRise = easeSmoothDissolve(clamp01((diveRaw - 0.62) / 0.36));
  const surfaceWashOpacity =
    elapsedMs < viewSwapMs
      ? Number(washRise.toFixed(4))
      : Number((1 - arrivalProgress).toFixed(4));

  return {
    progress,
    centerProgress,
    spinProgress,
    focusPull,
    diveProgress,
    arrivalProgress,
    yawOffset: profile.yawDelta * spinProgress,
    pitchOffset: profile.pitchDelta * spinProgress,
    rollOffset: profile.rollDelta * spinProgress,
    orbitAngleOffsetDeg: profile.orbitAngleDeltaDeg * spinProgress,
    prismPhaseOffset: profile.prismPhaseDelta * spinProgress,
    totalScale,
    strokeCompensation,
    lodOpacity,
    globeLinesOpacity,
    slewRingAngleDeg,
    slewRingOpacity,
    reticleScale,
    reticleOpacity,
    backdropOpacity,
    surfaceWashOpacity,
    shouldSwapView: elapsedMs >= viewSwapMs,
    isComplete: elapsedMs >= totalDurationMs,
  };
}
