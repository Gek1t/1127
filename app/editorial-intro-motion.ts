export type HomeIntroPhase = "idle" | "igniting" | "docking" | "settled";

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
  headerHeight?: number;
}

export interface GlobeDockOffset {
  dx: number;
  dy: number;
  scale: number;
}

export const HOME_INTRO_TIMING = {
  igniteDurationMs: 1150,
  dockDurationMs: 920,
  totalDurationMs: 2070,
  quickReturnDurationMs: 560,
  scrollAbortThresholdPx: 48,
} as const;

export const GLOBE_CRUISE_YAW_RAD_PER_SEC = 0.068;
export const GLOBE_IGNITION_PEAK_YAW_RAD_PER_SEC = 0.92;

/**
 * Pure FLIP geometry helper: computes the exact GPU translation (dx, dy) and
 * scale needed to stage the resting Hero orbital globe cleanly at viewport
 * center before gliding it to its resting right-hand Hero slot.
 */
export function computeGlobeDockOffset(
  stageRect: RectBox,
  viewport: ViewportSize,
): GlobeDockOffset {
  if (
    stageRect.width <= 0 ||
    stageRect.height <= 0 ||
    viewport.width <= 0 ||
    viewport.height <= 0
  ) {
    return { dx: 0, dy: 0, scale: 1 };
  }

  const headerHeight = viewport.headerHeight ?? 76;
  const usableHeight = Math.max(320, viewport.height - headerHeight);

  const stageCenterX = stageRect.left + stageRect.width * 0.5;
  const stageCenterY = stageRect.top + stageRect.height * 0.5;

  const targetCenterX = viewport.width * 0.5;
  // Slightly above geometric center of usable area for optical balance
  const targetCenterY = headerHeight + usableHeight * 0.47;

  // Keep scale generous on desktop while guaranteeing zero viewport overflow
  const desiredScale =
    viewport.width >= 1120 ? 1.16 : viewport.width >= 820 ? 1.08 : 1.0;
  const maxSafeWidthScale = (viewport.width * 0.86) / stageRect.width;
  const maxSafeHeightScale = (usableHeight * 0.68) / stageRect.height;
  const scale = Number(
    Math.max(
      0.88,
      Math.min(desiredScale, maxSafeWidthScale, maxSafeHeightScale),
    ).toFixed(3),
  );

  // Clamp dy so the globe never collides with the sticky header or bottom edge
  const rawDx = targetCenterX - stageCenterX;
  const rawDy = targetCenterY - stageCenterY;
  const maxAbsDx = viewport.width * 0.48;
  const maxAbsDy = usableHeight * 0.42;

  const dx = Math.round(Math.max(-maxAbsDx, Math.min(maxAbsDx, rawDx)));
  const dy = Math.round(Math.max(-maxAbsDy, Math.min(maxAbsDy, rawDy)));

  return { dx, dy, scale };
}

/**
 * Computes angular yaw velocity (rad/s) during the opening sequence so the
 * globe spins briskly while drawing/igniting and smoothly settles into its
 * calm gallery cruise speed as it docks into the Hero slot.
 */
export function computeIgnitionYawVelocity(
  elapsedMs: number,
  igniteDurationMs: number = HOME_INTRO_TIMING.igniteDurationMs,
  dockDurationMs: number = HOME_INTRO_TIMING.dockDurationMs,
): number {
  if (elapsedMs <= 0) {
    return GLOBE_IGNITION_PEAK_YAW_RAD_PER_SEC;
  }
  const totalMs = Math.max(1, igniteDurationMs + dockDurationMs);
  if (elapsedMs >= totalMs) {
    return GLOBE_CRUISE_YAW_RAD_PER_SEC;
  }

  const progress = Math.max(0, Math.min(1, elapsedMs / totalMs));
  // Cubic ease-out deceleration from peak ignition spin to gallery cruise
  const decay = Math.pow(1 - progress, 3);
  return (
    GLOBE_CRUISE_YAW_RAD_PER_SEC +
    (GLOBE_IGNITION_PEAK_YAW_RAD_PER_SEC - GLOBE_CRUISE_YAW_RAD_PER_SEC) *
      decay
  );
}

/**
 * Deterministic state machine for the homepage opening sequence.
 */
export function resolveHomeIntroPhase(
  elapsedMs: number,
  options: {
    reducedMotion: boolean;
    aborted: boolean;
    igniteDurationMs?: number;
    dockDurationMs?: number;
  },
): HomeIntroPhase {
  if (options.reducedMotion || options.aborted) {
    return "settled";
  }
  const igniteMs = options.igniteDurationMs ?? HOME_INTRO_TIMING.igniteDurationMs;
  const dockMs = options.dockDurationMs ?? HOME_INTRO_TIMING.dockDurationMs;
  if (elapsedMs < igniteMs) {
    return "igniting";
  }
  if (elapsedMs < igniteMs + dockMs) {
    return "docking";
  }
  return "settled";
}

/**
 * Decides whether to play the full centered-globe ignition sequence, a brisk
 * return settle (when returning to Home inside the same SPA session), or skip
 * straight to settled (reduced motion or deep-linked scrolled state).
 */
export function selectHomeIntroMode(options: {
  reducedMotion: boolean;
  initialScrollY: number;
  hasPlayedFullIntro: boolean;
}): "full" | "quick" | "skip" {
  if (
    options.reducedMotion ||
    options.initialScrollY > HOME_INTRO_TIMING.scrollAbortThresholdPx
  ) {
    return "skip";
  }
  if (options.hasPlayedFullIntro) {
    return "quick";
  }
  return "full";
}
