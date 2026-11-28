import {
  computeFanCardTransform,
  type EventsMode,
  type FanCardTransform,
} from "./events-utils";

export interface TabPillMetrics {
  left: number;
  width: number;
}

export interface SlidingTabPillState {
  left: number;
  width: number;
  visible: boolean;
}

export interface EventsFeedKeyParams {
  mode: EventsMode;
  filter: string;
  competitionCategory: string;
  search: string;
}

/**
 * Computes the 3D fan card transform for both the initial gathered-deck state
 * (`isDealt === false`) and the fanned-out resting arc (`isDealt === true`).
 */
export function computeFanCardDealTransform(
  index: number,
  activeIndex: number,
  total: number,
  isDealt: boolean,
): FanCardTransform {
  const resting = computeFanCardTransform(index, activeIndex, total);
  if (isDealt) {
    return resting;
  }

  const abs = Math.abs(resting.offset);
  const sign = Math.sign(resting.offset);
  return {
    offset: resting.offset,
    translateX: sign * abs * 16,
    translateY: 28 + abs * 7,
    rotateZ: sign * abs * 1.1,
    scale: Number(Math.max(0.84, 0.93 - abs * 0.025).toFixed(3)),
    opacity: 0,
    zIndex: resting.zIndex,
  };
}

/**
 * Returns center-out stagger delay (ms) only while the deck is unfurling.
 * Once settled (`isDealing === false`), returns 0ms so clicking or stepping
 * cards responds with zero perceived latency.
 */
export function getFanDealDelayMs(absOffset: number, isDealing: boolean): number {
  if (!isDealing) return 0;
  const safeOffset = Math.max(0, Math.floor(Number.isFinite(absOffset) ? absOffset : 0));
  return Math.min(200, safeOffset * 68);
}

/**
 * Computes capped cascade delay (ms) for museum ledger rows so long feeds stay crisp.
 */
export function getEventRowStaggerMs(index: number, maxDelayMs = 315): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  const safeMax = Math.max(0, Number.isFinite(maxDelayMs) ? maxDelayMs : 315);
  return Math.min(safeMax, safeIndex * 45);
}

/**
 * Computes sliding ink pill geometry inside `.ed-ev-tabs-scroll`.
 */
export function computeSlidingTabPill(
  tab: TabPillMetrics | null | undefined,
  containerScrollWidth: number,
): SlidingTabPillState {
  if (
    !tab ||
    !Number.isFinite(tab.left) ||
    !Number.isFinite(tab.width) ||
    !Number.isFinite(containerScrollWidth) ||
    tab.width <= 0 ||
    containerScrollWidth <= 0
  ) {
    return { left: 0, width: 0, visible: false };
  }

  const clampedLeft = Math.max(0, Number(tab.left.toFixed(2)));
  const clampedWidth = Math.min(
    containerScrollWidth,
    Math.max(0, Number(tab.width.toFixed(2))),
  );

  return {
    left: clampedLeft,
    width: clampedWidth,
    visible: clampedWidth > 0,
  };
}

/**
 * Builds a deterministic transition key for the dispatch ledger feed so mode,
 * category, and tab switches trigger a crisp re-entry cascade without flickering
 * on trailing spaces in search.
 */
export function buildEventsFeedTransitionKey(params: EventsFeedKeyParams): string {
  const normalizedSearch = params.search.trim().toLowerCase();
  return [
    params.mode,
    params.filter,
    params.competitionCategory,
    normalizedSearch,
  ].join("|");
}
