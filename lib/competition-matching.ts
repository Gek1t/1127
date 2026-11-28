export interface TeamSizeOption {
  size: 1 | 2 | 3;
  index: string;
  title: string;
  description: string;
}

export const TEAM_SIZE_OPTIONS: TeamSizeOption[] = [
  {
    size: 1,
    index: "01",
    title: "未组队（1 人）",
    description: "单人进入互补匹配池，与其他成员双向互选组队",
  },
  {
    size: 2,
    index: "02",
    title: "已有 2 人",
    description: "携现有搭档寻找第 3 位能力互补的参赛队友",
  },
  {
    size: 3,
    index: "03",
    title: "已有 3 人",
    description: "队伍已满员，直接输入队名完成本站组队登记",
  },
];

export interface PoolProgress {
  completed: number;
  threshold: number;
  ratio: number;
  percent: number;
  unlocked: boolean;
  paddedCompleted: string;
  paddedThreshold: string;
  caption: string;
}

/**
 * Computes normalized matching pool readiness metrics and copy.
 */
export function computePoolProgress(
  completed: number,
  threshold = 10,
): PoolProgress {
  const safeThreshold = Math.max(1, Math.floor(threshold));
  const safeCompleted = Math.max(0, Math.floor(Number.isFinite(completed) ? completed : 0));
  const ratio = Math.min(1, safeCompleted / safeThreshold);
  const percent = Math.round(ratio * 100);
  const unlocked = safeCompleted >= safeThreshold;

  return {
    completed: safeCompleted,
    threshold: safeThreshold,
    ratio,
    percent,
    unlocked,
    paddedCompleted: String(safeCompleted).padStart(2, "0"),
    paddedThreshold: String(safeThreshold).padStart(2, "0"),
    caption: unlocked
      ? `已有 ${safeCompleted} 人完成逻辑测评，互补互选池已开放。`
      : `已有 ${safeCompleted}/${safeThreshold} 人完成逻辑测评，满 ${safeThreshold} 人开放互选。`,
  };
}

export interface PaginatedCandidates<T> {
  groupCount: number;
  safeGroup: number;
  visibleItems: T[];
}

/**
 * Slices candidates cleanly into fixed-size groups with bounds clamping.
 */
export function paginateCandidates<T>(
  items: T[],
  groupIndex: number,
  perGroup = 2,
): PaginatedCandidates<T> {
  const safePerGroup = Math.max(1, Math.floor(perGroup));
  const groupCount = Math.ceil(items.length / safePerGroup);
  const safeGroup =
    groupCount <= 0
      ? 0
      : Math.max(0, Math.min(Math.floor(groupIndex), groupCount - 1));
  const start = safeGroup * safePerGroup;

  return {
    groupCount,
    safeGroup,
    visibleItems: items.slice(start, start + safePerGroup),
  };
}

export function isMcmCompetition(title: string | null | undefined, id?: string): boolean {
  if (id === "mcm") return true;
  if (!title) return false;
  return /美赛|MCM|ICM/i.test(title);
}

export type MatchingStage = "auth" | "catalog" | "setup" | "team";
export type TransitionDirection = "enter" | "forward" | "backward";

const STAGE_DEPTH: Record<MatchingStage, number> = {
  auth: 0,
  catalog: 1,
  setup: 2,
  team: 3,
};

/**
 * Resolves the active matching view stage from authentication, selected competition, and team state.
 */
export function resolveMatchingStage(input: {
  authenticated: boolean;
  competition: string;
  hasTeam: boolean;
}): MatchingStage {
  if (!input.authenticated) return "auth";
  if (!input.competition) return "catalog";
  if (input.hasTeam) return "team";
  return "setup";
}

/**
 * Determines animation direction when transitioning between matching stages.
 */
export function resolveTransitionDirection(
  previous: MatchingStage | null,
  next: MatchingStage,
): TransitionDirection {
  if (!previous || previous === next) return "enter";
  return STAGE_DEPTH[next] > STAGE_DEPTH[previous] ? "forward" : "backward";
}

export type SelectionStatus = "mutual" | "waiting";
export type PairChoiceState = "mutual" | "waiting" | "incoming" | "none";

export interface SelectionRecord {
  id: string;
  nickname: string;
  size: number;
  campus: string | null;
  major: string | null;
  roles: string[];
  directions: string[];
  theySelectedMe: boolean;
  status: SelectionStatus;
  wechat: string | null;
  email: string | null;
  contactShared: boolean;
}

export interface IncomingSelectionRecord {
  id: string;
  nickname: string;
  size: number;
  campus: string | null;
  major: string | null;
  roles: string[];
  directions: string[];
}

export interface SelectionLedgerSummary {
  totalSelected: number;
  mutualCount: number;
  waitingCount: number;
  incomingCount: number;
  approvedContactsCount: number;
}

/**
 * Classifies the mutual choice relationship between the viewer and a pool peer.
 */
export function classifySelectionStatus(
  weSelected: boolean,
  theySelected: boolean,
): PairChoiceState {
  if (weSelected && theySelected) return "mutual";
  if (weSelected) return "waiting";
  if (theySelected) return "incoming";
  return "none";
}

/**
 * Determines whether contact details may be disclosed between two pool peers.
 * Requires mutual selection, both accounts active, and both members opting in to contact sharing.
 */
export function shouldRevealSelectionContact(input: {
  mutual: boolean;
  viewerConsent: boolean;
  peerConsent: boolean;
  viewerActive: boolean;
  peerActive: boolean;
}): boolean {
  return Boolean(
    input.mutual &&
      input.viewerConsent &&
      input.peerConsent &&
      input.viewerActive &&
      input.peerActive,
  );
}

/**
 * Sorts outgoing selection records with mutual approvals first, then waiting selections.
 */
export function sortSelectionRecords(
  records: SelectionRecord[],
): SelectionRecord[] {
  return [...records].sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === "mutual" ? -1 : 1;
    }
    return a.nickname.localeCompare(b.nickname, "zh-CN") || a.id.localeCompare(b.id);
  });
}

/**
 * Computes summary counters for the competition matching selection ledger.
 */
export function summarizeSelectionLedger(
  selections: SelectionRecord[],
  incoming: IncomingSelectionRecord[],
): SelectionLedgerSummary {
  let mutualCount = 0;
  let waitingCount = 0;
  let approvedContactsCount = 0;

  for (const item of selections) {
    if (item.status === "mutual") {
      mutualCount += 1;
      if (item.wechat || item.email) {
        approvedContactsCount += 1;
      }
    } else {
      waitingCount += 1;
    }
  }

  return {
    totalSelected: selections.length,
    mutualCount,
    waitingCount,
    incomingCount: incoming.length,
    approvedContactsCount,
  };
}

/**
 * Determines whether the STEP 01 team-size selector should be shown at the top of the setup stage.
 * Once a member has entered the unlocked 1-person or 2-person matching pool, hide the redundant
 * 3-option selector unless they explicitly click to edit their team size.
 */
export function shouldShowSizeSelector(input: {
  entrySize: number | null | undefined;
  selectedSize: 1 | 2 | 3;
  poolUnlocked: boolean;
  editingSize: boolean;
}): boolean {
  if (input.editingSize) return true;
  if (!input.poolUnlocked) return true;
  if (input.selectedSize === 3) return true;
  const enrolledInMatching =
    (input.entrySize === 1 || input.entrySize === 2) &&
    input.entrySize === input.selectedSize;
  return !enrolledInMatching;
}



