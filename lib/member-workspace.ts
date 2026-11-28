export type WorkspaceStepId = "profile" | "assessment" | "matching" | "approval";

export type WorkspaceStepState = "done" | "current" | "upcoming";

export interface WorkspaceStep {
  id: WorkspaceStepId;
  index: string;
  label: string;
  state: WorkspaceStepState;
  statusText: string;
}

export interface WorkspaceProgressSummary {
  steps: WorkspaceStep[];
  completedCount: number;
  activeStepId: WorkspaceStepId | null;
}

export interface WorkspaceProgressInput {
  hasProfile: boolean;
  hasReport: boolean;
  hasTeam: boolean;
  teamApproved: boolean;
}

export interface MemberMetaInput {
  major?: string | null;
  grade?: string | null;
  campus?: string | null;
  hours?: string | null;
}

export interface TeamStatusMeta {
  label: string;
  tone: "proposed" | "pending" | "approved" | "neutral";
}

/**
 * Computes the 4-stage member workspace progression rail state.
 * The first incomplete stage is highlighted as "current"; earlier completed stages
 * are marked "done"; later incomplete stages remain "upcoming".
 */
export function computeWorkspaceSteps(
  input: WorkspaceProgressInput,
): WorkspaceProgressSummary {
  const definitions: Array<{ id: WorkspaceStepId; index: string; label: string; done: boolean }> = [
    { id: "profile", index: "01", label: "资料登记", done: input.hasProfile },
    { id: "assessment", index: "02", label: "十题测评", done: input.hasProfile && input.hasReport },
    { id: "matching", index: "03", label: "双向选择", done: input.hasProfile && input.hasTeam },
    {
      id: "approval",
      index: "04",
      label: "队伍确认",
      done: input.hasProfile && input.hasTeam && input.teamApproved,
    },
  ];

  let activeStepId: WorkspaceStepId | null = null;
  let completedCount = 0;

  const steps: WorkspaceStep[] = definitions.map((def) => {
    if (def.done) {
      completedCount += 1;
      return {
        id: def.id,
        index: def.index,
        label: def.label,
        state: "done",
        statusText: "已完成",
      };
    }
    if (activeStepId === null) {
      activeStepId = def.id;
      return {
        id: def.id,
        index: def.index,
        label: def.label,
        state: "current",
        statusText: "进行中",
      };
    }
    return {
      id: def.id,
      index: def.index,
      label: def.label,
      state: "upcoming",
      statusText: "待解锁",
    };
  });

  return {
    steps,
    completedCount,
    activeStepId,
  };
}

/**
 * Formats unboxed member metadata segments cleanly without empty tokens.
 */
export function formatMemberMeta(profile: MemberMetaInput | null | undefined): string[] {
  if (!profile) return [];
  const raw = [profile.major, profile.grade, profile.campus, profile.hours];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of raw) {
    const trimmed = typeof item === "string" ? item.trim() : "";
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

/**
 * Maps raw team workflow status to user-facing Chinese editorial copy.
 */
export function getTeamStatusMeta(status: string | null | undefined): TeamStatusMeta {
  switch (status) {
    case "proposed":
      return { label: "等待三人逐一确认", tone: "proposed" };
    case "pending":
      return { label: "已全员确认，等待主办方审核", tone: "pending" };
    case "approved":
      return { label: "主办方已审核通过", tone: "approved" };
    default:
      return { label: status ? String(status) : "组队进度同步中", tone: "neutral" };
  }
}
