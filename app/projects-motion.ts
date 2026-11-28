import type { ProjectRole, ProjectStageId, ProjectTrackId } from "./project-catalog";

export interface RectMetrics {
  left: number;
  width: number;
}

export interface SlidingTabGeometry {
  left: number;
  width: number;
  visible: boolean;
}

export interface WallFilterSnapshot {
  track: "all" | ProjectTrackId;
  stage: "all" | ProjectStageId;
  role: "all" | ProjectRole;
  scope: "all" | "mine";
  query: string;
}

/**
 * Computes architectural stagger delay (ms) for the 3 staggered track gallery plates.
 */
export function getTrackEntranceDelayMs(index: number): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  return 280 + safeIndex * 85;
}

/**
 * Computes SVG wireframe stroke draw-in delay (ms) paired with each track plate.
 */
export function getTrackArcDrawDelayMs(index: number): number {
  return getTrackEntranceDelayMs(index) + 120;
}

/**
 * Computes capped stagger delay (ms) for project cards in the Obsidian Theater wall
 * so large directories never feel sluggish.
 */
export function getProjectCardStaggerMs(index: number, maxDelayMs = 320): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  const safeMax = Math.max(0, Number.isFinite(maxDelayMs) ? maxDelayMs : 320);
  return Math.min(safeMax, safeIndex * 55);
}

/**
 * Computes staggered entrance delay (ms) for the 3 inaugural No. 001 milestone steps
 * when the Obsidian Theater expands.
 */
export function getInauguralStepDelayMs(index: number): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  return 110 + safeIndex * 85;
}

/**
 * Computes relative left/width geometry for the sliding active pill inside `.ed-p3-stage-tabs`.
 */
export function computeSlidingTabGeometry(
  tabRect: RectMetrics | null | undefined,
  containerRect: RectMetrics | null | undefined,
): SlidingTabGeometry {
  if (!tabRect || !containerRect) {
    return { left: 0, width: 0, visible: false };
  }
  if (
    !Number.isFinite(tabRect.left) ||
    !Number.isFinite(tabRect.width) ||
    !Number.isFinite(containerRect.left) ||
    !Number.isFinite(containerRect.width) ||
    tabRect.width <= 0 ||
    containerRect.width <= 0
  ) {
    return { left: 0, width: 0, visible: false };
  }

  const rawLeft = tabRect.left - containerRect.left;
  const clampedLeft = Math.max(0, Number(rawLeft.toFixed(2)));
  const clampedWidth = Math.min(
    containerRect.width,
    Math.max(0, Number(tabRect.width.toFixed(2))),
  );

  return {
    left: clampedLeft,
    width: clampedWidth,
    visible: clampedWidth > 0,
  };
}

/**
 * Builds a deterministic filter transition key for the Obsidian Theater wall content.
 * Trims whitespace and normalizes casing so trivial trailing spaces do not re-trigger animations.
 */
export function buildWallTransitionKey(filters: WallFilterSnapshot): string {
  const normalizedQuery = filters.query.trim().toLowerCase();
  return [
    filters.track,
    filters.stage,
    filters.role,
    filters.scope,
    normalizedQuery,
  ].join("|");
}
