"use client";

import { CSSProperties, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  LogIn,
  Mail,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Undo2,
  UserCheck,
  Users,
} from "lucide-react";
import { clubApi } from "./club-admin";
import {
  IncomingSelectionRecord,
  SelectionRecord,
  TEAM_SIZE_OPTIONS,
  TransitionDirection,
  computePoolProgress,
  isMcmCompetition,
  paginateCandidates,
  resolveMatchingStage,
  resolveTransitionDirection,
  shouldShowSizeSelector,
  summarizeSelectionLedger,
} from "../lib/competition-matching";
import { bindBidirectionalReveal } from "../lib/scroll-choreography";
import "./competition-matching.css";

type Competition = { id: string; title: string };
type MatchState = {
  entry: {
    size: number;
    currentSize: number | null;
    name: string | null;
    teamId: string | null;
    confirmed: number | null;
  } | null;
  roster: {
    nickname: string;
    confirmed: number;
    isSelf: number;
    wechat: string | null;
    email: string | null;
  }[];
  candidates: {
    id: string;
    nickname: string;
    size: number;
    chosen: number;
    selectedMe?: number;
    campus: string | null;
    major: string | null;
    roles: string[];
    directions: string[];
  }[];
  mutualMatches?: { id: string; nickname: string }[];
  selections?: SelectionRecord[];
  incomingSelections?: IncomingSelectionRecord[];
  potentialTeammates?: { id: string; nickname: string; chosen: number }[];
  completed: number;
};

export default function CompetitionMatching({
  authenticated,
  onLogin,
  onEditProfile,
}: {
  preferredCompetition?: string;
  authenticated: boolean;
  onLogin: () => void;
  onEditProfile: () => void;
}) {
  const pageRef = useRef<HTMLElement | null>(null);
  const [catalog, setCatalog] = useState<Competition[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [competition, setCompetition] = useState("");
  const [navDirection, setNavDirection] = useState<TransitionDirection>("enter");
  const [size, setSize] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [state, setState] = useState<MatchState | null>(null);
  const [loadedPath, setLoadedPath] = useState("");
  const [candidateGroup, setCandidateGroup] = useState(0);
  const [poolTab, setPoolTab] = useState<"selections" | "candidates">("selections");
  const [editingSize, setEditingSize] = useState(false);
  const [withdrawingIds, setWithdrawingIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const path = competition
    ? "competition-matching/" + encodeURIComponent(competition)
    : "";
  const isLoading = Boolean(authenticated && path && loadedPath !== path && !error);
  const isBusy = busy || isLoading;

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    clubApi("competition-matching")
      .then((items: Competition[]) => {
        if (active) {
          setCatalog(items);
          setCatalogLoaded(true);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setError(err.message);
          setCatalogLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated || !path) return;
    let active = true;
    clubApi(path)
      .then((data: MatchState) => {
        if (!active) return;
        setState(data);
        setLoadedPath(path);
        const hasActivity =
          (data.selections?.length ?? 0) > 0 ||
          (data.incomingSelections?.length ?? 0) > 0;
        setPoolTab(hasActivity ? "selections" : "candidates");
        if (data.entry?.teamId) {
          setNavDirection("forward");
        }
        if (
          data.entry?.currentSize === 1 ||
          data.entry?.currentSize === 2 ||
          data.entry?.currentSize === 3
        ) {
          setSize(data.entry.currentSize);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setError(err.message);
          setLoadedPath(path);
        }
      });
    return () => {
      active = false;
    };
  }, [authenticated, path]);

  useEffect(() => {
    if (!cancelDialogOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCancelDialogOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancelDialogOpen]);

  const activeComp = catalog.find((item) => item.id === competition);
  const compTitle = activeComp?.title ?? "竞赛组队";
  const isMcm = isMcmCompetition(activeComp?.title, competition);
  const entry = state?.entry;
  const roster = state?.roster ?? [];
  const mutualMatches = state?.mutualMatches ?? [];
  const selections = state?.selections ?? [];
  const incomingSelections = state?.incomingSelections ?? [];
  const ledgerSummary = summarizeSelectionLedger(selections, incomingSelections);
  const mutualIds = new Set(mutualMatches.map((match) => match.id));
  const complete =
    Boolean(entry) &&
    roster.length > 0 &&
    roster.every((member) => member.confirmed);

  const stage = resolveMatchingStage({
    authenticated,
    competition,
    hasTeam: Boolean(entry?.teamId),
  });
  const stageKey = competition ? `${stage}-${competition}` : stage;
  const dossierKey = competition ? `comp-${competition}` : "catalog";

  const candidates = state?.candidates ?? [];
  const { groupCount, safeGroup: visibleGroup, visibleItems: visibleCandidates } =
    paginateCandidates(candidates, candidateGroup, 4);
  const candidateCount = candidates.length;

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    return bindBidirectionalReveal({
      root,
      motionClass: "cm-scroll-motion",
      revealSelector: "[data-cm-reveal]",
      revealedAttr: "data-cm-revealed",
      delayVar: "--cm-delay",
      batchDelayStepMs: 65,
      maxBatchDelayMs: 260,
    });
  }, [stageKey, candidateCount, visibleGroup, complete, poolTab, selections.length, incomingSelections.length]);

  const copyWechat = async (id: string, value: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      }
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      setCopiedId(id);
    }
  };

  async function update(
    action: "join" | "create" | "choose" | "unchoose" | "confirm" | "leave" | "cancel" | "refresh",
    target?: string,
  ) {
    setBusy(true);
    setError("");
    const isWithdrawing = action === "unchoose" && Boolean(target);
    if (isWithdrawing && target) {
      setWithdrawingIds((prev) => ({ ...prev, [target]: true }));
    }
    try {
      const refreshingCandidates =
        action === "join" && state?.entry?.currentSize === size && !editingSize;
      const request = action === "refresh" || refreshingCandidates
        ? clubApi(path)
        : clubApi(path, "POST", {
            action,
            size,
            name,
            target,
            teamId: state?.entry?.teamId,
          });
      const next: MatchState = isWithdrawing
        ? (
            await Promise.all([
              request,
              new Promise<void>((resolve) => window.setTimeout(resolve, 360)),
            ])
          )[0]
        : await request;
      const nextStage = resolveMatchingStage({
        authenticated,
        competition,
        hasTeam: Boolean(next.entry?.teamId),
      });
      if (nextStage !== stage) {
        setNavDirection(resolveTransitionDirection(stage, nextStage));
      }
      setState(next);
      if (action === "join" || action === "create") {
        setEditingSize(false);
      }
      if (action === "join") {
        const groups = Math.max(1, Math.ceil(next.candidates.length / 4));
        setCandidateGroup(refreshingCandidates ? (visibleGroup + 1) % groups : 0);
      }
      if (action === "cancel") {
        setCancelDialogOpen(false);
        setEditingSize(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "暂时无法完成操作");
    } finally {
      if (isWithdrawing && target) {
        setWithdrawingIds((prev) => {
          const nextMap = { ...prev };
          delete nextMap[target];
          return nextMap;
        });
      }
      setBusy(false);
    }
  }

  const pool = computePoolProgress(state?.completed ?? 0, 10);
  const showSizeSelector = shouldShowSizeSelector({
    entrySize: entry?.currentSize,
    selectedSize: size,
    poolUnlocked: pool.unlocked,
    editingSize,
  });
  const inPoolWorkspace =
    !showSizeSelector && size !== 3 && entry?.currentSize === size && Boolean(state) && pool.unlocked;

  const cancelMessage = entry?.teamId
    ? "取消报名会解除本站的美赛队伍登记。通过互选组队的其他成员将回到匹配池。确定取消吗？"
    : "确定取消美赛报名？你的互选记录将清除，之后可以重新报名。";

  const handleSelectCompetition = (compId: string) => {
    setError("");
    setNavDirection(resolveTransitionDirection(stage, "setup"));
    setCompetition(compId);
    setState(null);
    setLoadedPath("");
    setCandidateGroup(0);
    setPoolTab("selections");
    setEditingSize(false);
    setWithdrawingIds({});
    setSize(1);
    setName("");
  };

  const handleBackToCatalog = () => {
    setNavDirection(resolveTransitionDirection(stage, "catalog"));
    setCompetition("");
    setState(null);
    setLoadedPath("");
    setCandidateGroup(0);
    setPoolTab("selections");
    setEditingSize(false);
    setWithdrawingIds({});
    setSize(1);
    setName("");
    setError("");
  };

  return (
    <section
      ref={pageRef}
      className="cm-page"
      aria-label="竞赛组队"
      data-testid="competition-matching"
      data-stage={stage}
      data-dir={navDirection}
    >
      <div className="cm-shell">
        {/* Left Column: Matte Brushed Obsidian Dossier & Pool Gauge */}
        <aside className="cm-dossier" aria-label="组队项目信息">
          <span
            key={`accent-${dossierKey}`}
            className="cm-dossier-accent"
            data-dir={navDirection}
            aria-hidden="true"
          />

          <div
            key={`top-${dossierKey}`}
            className="cm-dossier-top cm-dossier-morph"
            data-dir={navDirection}
          >
            {authenticated && competition && (
              <button
                type="button"
                className="cm-back-btn cm-stagger"
                style={{ "--cm-i": 0 } as CSSProperties}
                disabled={isBusy}
                onClick={handleBackToCatalog}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>返回比赛列表</span>
              </button>
            )}

            <span
              className="cm-kicker cm-stagger"
              style={{ "--cm-i": 1 } as CSSProperties}
            >
              {competition
                ? isMcm
                  ? "MCM / ICM 2027 · TEAM MATCHING"
                  : "COMPETITION · TEAM MATCHING"
                : "IOT CLUB · TEAM MATCHING"}
            </span>

            <h1
              className="cm-title cm-stagger"
              style={{ "--cm-i": 2 } as CSSProperties}
            >
              {compTitle}
            </h1>

            <p
              className="cm-subtitle cm-stagger"
              style={{ "--cm-i": 3 } as CSSProperties}
            >
              选择队伍现有人数。未组队或已有两人可参与互选，已有三人可直接登记队名。
            </p>
          </div>

          <div
            key={`foot-${dossierKey}`}
            className="cm-dossier-foot cm-dossier-morph-foot"
            data-dir={navDirection}
          >
            {authenticated && competition ? (
              <>
                <span
                  className="cm-gauge-label cm-stagger"
                  style={{ "--cm-i": 1 } as CSSProperties}
                >
                  {pool.unlocked ? "匹配池已开放" : "匹配池开启进度"}
                </span>
                <div
                  className="cm-gauge-numbers cm-stagger"
                  style={{ "--cm-i": 2 } as CSSProperties}
                >
                  <span className="cm-gauge-current">{pool.paddedCompleted}</span>
                  <span className="cm-gauge-total">/ {pool.paddedThreshold}</span>
                </div>
                <div
                  className="cm-gauge-track"
                  role="progressbar"
                  aria-label="逻辑测评完成人数进度"
                  aria-valuenow={pool.completed}
                  aria-valuemin={0}
                  aria-valuemax={pool.threshold}
                >
                  <div
                    key={`fill-${dossierKey}-${pool.percent}`}
                    className="cm-gauge-fill"
                    style={{ width: `${pool.percent}%` }}
                  />
                </div>
                <p
                  className="cm-gauge-caption cm-stagger"
                  style={{ "--cm-i": 3 } as CSSProperties}
                >
                  {state ? pool.caption : "正在同步匹配池状态…"}
                </p>

                {pool.unlocked && entry?.currentSize && entry.currentSize < 3 && !entry.teamId && (
                  <div
                    className="cm-dossier-ledger cm-stagger"
                    style={{ "--cm-i": 3 } as CSSProperties}
                    aria-label="当前互选统计"
                  >
                    <div className="cm-dossier-stat">
                      <span className="cm-dossier-stat-val">
                        {String(ledgerSummary.totalSelected).padStart(2, "0")}
                      </span>
                      <span className="cm-dossier-stat-key">我已选择</span>
                    </div>
                    <div className="cm-dossier-stat is-mutual">
                      <span className="cm-dossier-stat-val">
                        {String(ledgerSummary.mutualCount).padStart(2, "0")}
                      </span>
                      <span className="cm-dossier-stat-key">对方已通过</span>
                    </div>
                    <div className="cm-dossier-stat">
                      <span className="cm-dossier-stat-val">
                        {String(ledgerSummary.incomingCount).padStart(2, "0")}
                      </span>
                      <span className="cm-dossier-stat-key">待我回应</span>
                    </div>
                  </div>
                )}

                {entry && (
                  <div
                    className="cm-dossier-danger cm-stagger"
                    style={{ "--cm-i": 4 } as CSSProperties}
                  >
                    {competition !== "mcm" && !complete && (
                      <button
                        type="button"
                        className="cm-ghost-danger"
                        disabled={busy}
                        onClick={() => update("leave")}
                      >
                        退出当前匹配
                      </button>
                    )}
                    {competition === "mcm" && (
                      <button
                        type="button"
                        className="cm-ghost-danger"
                        disabled={busy}
                        onClick={() => setCancelDialogOpen(true)}
                      >
                        取消美赛报名
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <ol className="cm-rules-list" aria-label="组队步骤说明">
                <li
                  className="cm-rules-item cm-stagger"
                  style={{ "--cm-i": 2 } as CSSProperties}
                >
                  <span className="cm-rules-idx">01</span>
                  <span>选择目标赛事并确认当前队伍现有人数</span>
                </li>
                <li
                  className="cm-rules-item cm-stagger"
                  style={{ "--cm-i": 3 } as CSSProperties}
                >
                  <span className="cm-rules-idx">02</span>
                  <span>基于十题思维快照推荐互补候选伙伴</span>
                </li>
                <li
                  className="cm-rules-item cm-stagger"
                  style={{ "--cm-i": 4 } as CSSProperties}
                >
                  <span className="cm-rules-idx">03</span>
                  <span>双向互选并全员确认后，开放联系方式</span>
                </li>
              </ol>
            )}
          </div>
        </aside>

        {/* Right Column: Pure-White Architectural Action Sheet */}
        <div className="cm-stage" aria-busy={isBusy}>
          <div
            key={stageKey}
            className="cm-stage-view"
            data-stage={stage}
            data-dir={navDirection}
          >
            {!authenticated ? (
              <>
                <div className="cm-stage-body">
                  <div className="cm-empty-block">
                    <span
                      className="cm-empty-icon cm-item-in"
                      style={{ "--cm-i": 0 } as CSSProperties}
                      aria-hidden="true"
                    >
                      <LogIn size={20} />
                    </span>
                    <div
                      className="cm-step-kicker cm-item-in"
                      style={{ "--cm-i": 1 } as CSSProperties}
                    >
                      <span className="cm-step-code">ACCESS</span>
                      <span className="cm-step-dot" aria-hidden="true">
                        ·
                      </span>
                      <span>成员登录验证</span>
                    </div>
                    <h2
                      className="cm-stage-headline cm-item-in"
                      style={{ "--cm-i": 2 } as CSSProperties}
                    >
                      登录后参加竞赛组队
                    </h2>
                    <p
                      className="cm-stage-lead cm-item-in"
                      style={{ "--cm-i": 3 } as CSSProperties}
                    >
                      使用物联网社成员账号登录后，即可选择赛事、查看互补候选成员并登记你的三人参赛队伍。
                    </p>
                  </div>
                </div>
                <div className="cm-stage-foot">
                  <span className="cm-foot-note">
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>联系方式仅在双向同意后开放</span>
                  </span>
                  <div className="cm-foot-actions">
                    <button
                      type="button"
                      className="cm-primary-btn"
                      onClick={onLogin}
                    >
                      <span>登录后参加组队</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            ) : !competition ? (
              <>
                <div className="cm-stage-body">
                  {error && (
                    <div className="cm-error-bar" role="alert">
                      {error}
                    </div>
                  )}
                  <div
                    className="cm-step-kicker cm-item-in"
                    style={{ "--cm-i": 0 } as CSSProperties}
                  >
                    <span className="cm-step-code">CATALOG</span>
                    <span className="cm-step-dot" aria-hidden="true">
                      ·
                    </span>
                    <span>选择开放组队的竞赛项目</span>
                  </div>
                  {!catalogLoaded ? (
                    <div className="cm-catalog-skeleton" aria-label="正在加载赛事目录">
                      <span className="cm-skeleton-bar cm-skeleton-short" />
                      <span className="cm-skeleton-bar cm-skeleton-long" />
                    </div>
                  ) : catalog.length > 0 ? (
                    <div className="cm-catalog-list">
                      {catalog.map((item, idx) => (
                        <button
                          type="button"
                          key={item.id}
                          className="cm-catalog-row cm-item-in"
                          style={{ "--cm-i": idx + 1 } as CSSProperties}
                          onClick={() => handleSelectCompetition(item.id)}
                        >
                          <span className="cm-catalog-idx">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <div>
                            <span className="cm-catalog-title">{item.title}</span>
                            <span className="cm-catalog-sub">
                              支持单人/双人互补互选，或三人直接登记队名
                            </span>
                          </div>
                          <span className="cm-catalog-cta">
                            <span>进入组队</span>
                            <ArrowRight size={15} aria-hidden="true" />
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="cm-empty-block cm-item-in" style={{ "--cm-i": 1 } as CSSProperties}>
                      <span className="cm-empty-icon" aria-hidden="true">
                        <Users size={20} />
                      </span>
                      <p className="cm-stage-lead">当前暂无开放组队的赛事。</p>
                    </div>
                  )}
                </div>
                <div className="cm-stage-foot">
                  <span className="cm-foot-note">
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>实名与联系方式均按双方授权分层保护</span>
                  </span>
                </div>
              </>
            ) : entry?.teamId ? (
              <>
                <div className="cm-stage-body">
                  {error && (
                    <div className="cm-error-bar" role="alert">
                      {error}
                    </div>
                  )}
                  <div
                    className={`cm-team-status cm-item-in${complete ? " is-complete" : ""}`}
                    style={{ "--cm-i": 0 } as CSSProperties}
                  >
                    <span>{complete ? "组队成功" : "已匹配队友，等待确认"}</span>
                  </div>
                  <h2
                    className="cm-stage-headline cm-item-in"
                    style={{ "--cm-i": 1 } as CSSProperties}
                  >
                    {entry.name || `${compTitle}小队`}
                  </h2>
                  <p
                    className="cm-stage-lead cm-item-in"
                    style={{ "--cm-i": 2 } as CSSProperties}
                  >
                    本站已登记 {roster.length} 个成员账号 · 队伍人数 {entry.size} 人
                  </p>
                  {roster.length < entry.size && (
                    <p
                      className="cm-section-note cm-item-in"
                      style={{ marginTop: 8, "--cm-i": 2 } as CSSProperties}
                    >
                      报名时填报的线下队友人数计入队伍人数。下方名单仅显示已关联到本站队伍的账号。
                    </p>
                  )}

                  <div className="cm-roster">
                    {roster.map((member, index) => (
                      <div
                        className="cm-roster-row cm-item-in"
                        style={{ "--cm-i": index + 3 } as CSSProperties}
                        key={`${member.nickname}-${index}`}
                      >
                        <span className="cm-avatar" aria-hidden="true">
                          {member.nickname.slice(0, 1)}
                        </span>
                        <span className="cm-roster-name">
                          {member.nickname}
                          {member.isSelf ? "（你）" : ""}
                        </span>
                        <span
                          className={`cm-roster-state${
                            member.confirmed ? " is-confirmed" : ""
                          }`}
                        >
                          {member.confirmed ? "已确认" : "待确认"}
                        </span>
                      </div>
                    ))}
                  </div>

                  {complete && (
                    <section
                      className="cm-pool-section"
                      aria-label="联系队友"
                      data-cm-reveal=""
                    >
                      <div className="cm-pool-head">
                        <h3 className="cm-section-heading">联系队友</h3>
                        <button
                          type="button"
                          className="cm-secondary-btn"
                          onClick={onEditProfile}
                        >
                          管理我的联系方式与授权
                        </button>
                      </div>
                      {roster
                        .filter((member) => !member.isSelf)
                        .map((member, index) => (
                          <div
                            className="cm-contact-card"
                            key={`${member.nickname}-${index}`}
                          >
                            <strong>{member.nickname}</strong>
                            <div>
                              {member.wechat && (
                                <span>
                                  微信号：<strong>{member.wechat}</strong>
                                </span>
                              )}
                              {member.wechat && member.email && <span> · </span>}
                              {member.email && (
                                <a
                                  href={`mailto:${encodeURIComponent(
                                    member.email,
                                  ).replace(/%40/g, "@")}`}
                                >
                                  {member.email}
                                </a>
                              )}
                              {!member.wechat && !member.email && (
                                <span>双方同意交换并填写联系方式后可查看。</span>
                              )}
                            </div>
                          </div>
                        ))}
                      {roster.every((member) => member.isSelf) && (
                        <p className="cm-section-note">
                          目前只有你的账号登记在本站队伍中。
                        </p>
                      )}
                    </section>
                  )}
                </div>

                <div className="cm-stage-foot">
                  <span className="cm-foot-note">
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>全员确认后自动解锁双方授权的联系方式</span>
                  </span>
                  <div className="cm-foot-actions">
                    <button
                      type="button"
                      className="cm-secondary-btn"
                      disabled={busy}
                      onClick={() => update("refresh")}
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                      <span>刷新队伍</span>
                    </button>
                    {!complete && (
                      <button
                        type="button"
                        className="cm-primary-btn"
                        disabled={busy || Boolean(entry.confirmed)}
                        onClick={() => update("confirm")}
                      >
                        <span>{entry.confirmed ? "已确认" : "确认组队"}</span>
                        <Check size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="cm-stage-body">
                  {error && (
                    <div className="cm-error-bar" role="alert">
                      {error}
                    </div>
                  )}

                  {showSizeSelector && (
                    <>
                      <div
                        className="cm-step-kicker-bar cm-item-in"
                        style={{ "--cm-i": 0 } as CSSProperties}
                      >
                        <div className="cm-step-kicker">
                          <span className="cm-step-code">STEP 01</span>
                          <span className="cm-step-dot" aria-hidden="true">
                            ·
                          </span>
                          <span>队伍现有人数（包含你本人）</span>
                        </div>
                        {editingSize && entry?.currentSize && entry.currentSize < 3 && (
                          <button
                            type="button"
                            className="cm-inline-link"
                            onClick={() => {
                              setSize(entry.currentSize === 2 ? 2 : 1);
                              setEditingSize(false);
                            }}
                          >
                            返回匹配池
                          </button>
                        )}
                      </div>

                      <div
                        className="cm-size-group"
                        role="radiogroup"
                        aria-label="队伍现有人数（包含你本人）"
                      >
                        {TEAM_SIZE_OPTIONS.map((opt, idx) => {
                          const selected = size === opt.size;
                          return (
                            <button
                              type="button"
                              key={opt.size}
                              role="radio"
                              aria-checked={selected}
                              disabled={busy}
                              className={`cm-size-option cm-item-in${
                                selected ? " is-selected" : ""
                              }`}
                              style={{ "--cm-i": idx + 1 } as CSSProperties}
                              onClick={() => setSize(opt.size)}
                            >
                              <span className="cm-size-index">{opt.index}</span>
                              <span className="cm-size-copy">
                                <span className="cm-size-title">{opt.title}</span>
                                <span className="cm-size-desc">{opt.description}</span>
                              </span>
                              <span className="cm-size-check" aria-hidden="true">
                                <Check size={14} strokeWidth={2.5} />
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div
                        className={`cm-team-name-collapse${size === 3 ? " is-open" : ""}`}
                        aria-hidden={size !== 3}
                      >
                        <div className="cm-team-name-collapse-inner">
                          <div className="cm-team-name-box">
                            <label className="cm-team-name-label">
                              <span>队伍名称</span>
                              <input
                                type="text"
                                value={name}
                                maxLength={50}
                                tabIndex={size === 3 ? 0 : -1}
                                placeholder="请输入你的三人队伍名称（例如：太仓星链建模小队）"
                                onChange={(e) => setName(e.target.value)}
                              />
                              <span className="cm-team-name-hint">
                                提交后将直接为你们建立本站美赛队伍登记。
                              </span>
                            </label>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {inPoolWorkspace && state && (
                      <section
                        className="cm-pool-section cm-workspace-block is-primary-stage"
                        aria-label="互选进度与候选成员"
                      >
                        <div className="cm-view-tabs-bar">
                          <div className="cm-view-tabs" role="tablist" aria-label="匹配视图切换">
                            <button
                              type="button"
                              role="tab"
                              aria-selected={poolTab === "selections"}
                              className={`cm-view-tab${poolTab === "selections" ? " is-active" : ""}`}
                              onClick={() => setPoolTab("selections")}
                              data-testid="tab-selection-ledger"
                            >
                              <span>我的选择与互选进度</span>
                              <span className="cm-view-tab-count">
                                {String(ledgerSummary.totalSelected + ledgerSummary.incomingCount).padStart(2, "0")}
                              </span>
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={poolTab === "candidates"}
                              className={`cm-view-tab${poolTab === "candidates" ? " is-active" : ""}`}
                              onClick={() => setPoolTab("candidates")}
                              data-testid="tab-candidates-pool"
                            >
                              <span>推荐候选队友</span>
                              <span className="cm-view-tab-count">
                                {String(candidates.length).padStart(2, "0")}
                              </span>
                            </button>
                          </div>
                          <button
                            type="button"
                            className="cm-change-size-btn"
                            onClick={() => setEditingSize(true)}
                            data-testid="change-team-size-btn"
                          >
                            <span>{size === 1 ? "单人匹配中" : "双人匹配中"}</span>
                            <span className="cm-detail-sep" aria-hidden="true">·</span>
                            <span>修改人数</span>
                          </button>
                        </div>

                        {poolTab === "selections" ? (
                          <div
                            className="cm-ledger-panel"
                            data-testid="matching-selection-ledger"
                          >
                            <div className="cm-ledger-summary">
                              <div className="cm-ledger-metric">
                                <span className="cm-ledger-metric-label">我已选择</span>
                                <strong className="cm-ledger-metric-num">
                                  {String(ledgerSummary.totalSelected).padStart(2, "0")}
                                </strong>
                              </div>
                              <span className="cm-ledger-divider" aria-hidden="true" />
                              <div className="cm-ledger-metric is-mutual">
                                <span className="cm-ledger-metric-label">对方已通过</span>
                                <strong className="cm-ledger-metric-num">
                                  {String(ledgerSummary.mutualCount).padStart(2, "0")}
                                </strong>
                              </div>
                              <span className="cm-ledger-divider" aria-hidden="true" />
                              <div className="cm-ledger-metric">
                                <span className="cm-ledger-metric-label">等待对方回应</span>
                                <strong className="cm-ledger-metric-num">
                                  {String(ledgerSummary.waitingCount).padStart(2, "0")}
                                </strong>
                              </div>
                              <span className="cm-ledger-divider" aria-hidden="true" />
                              <div className="cm-ledger-metric is-incoming">
                                <span className="cm-ledger-metric-label">向你发出意向</span>
                                <strong className="cm-ledger-metric-num">
                                  {String(ledgerSummary.incomingCount).padStart(2, "0")}
                                </strong>
                              </div>
                            </div>

                            <div className="cm-ledger-group">
                              <div className="cm-pool-head">
                                <h3 className="cm-section-heading">我选择的队友</h3>
                              </div>

                              {selections.length === 0 ? (
                                <div className="cm-ledger-empty">
                                  <p className="cm-section-note">
                                    你还没有选择候选队友。切换到「推荐候选队友」查看当前匹配池成员。
                                  </p>
                                  <button
                                    type="button"
                                    className="cm-secondary-btn"
                                    onClick={() => setPoolTab("candidates")}
                                  >
                                    <span>浏览推荐候选队友</span>
                                    <ArrowRight size={14} aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <div className="cm-selection-list">
                                  {selections.map((item) => {
                                    const isMutual = item.status === "mutual";
                                    const isRowWithdrawing = Boolean(withdrawingIds[item.id]);
                                    return (
                                      <div
                                        key={item.id}
                                        className={`cm-selection-collapse${isRowWithdrawing ? " is-withdrawing" : ""}`}
                                      >
                                        <div className="cm-selection-collapse-inner">
                                          <article
                                            className={`cm-selection-row${isMutual ? " is-mutual" : " is-waiting"}${isRowWithdrawing ? " is-withdrawing" : ""}`}
                                            data-testid={`selection-row-${item.id}`}
                                            data-status={item.status}
                                          >
                                            <div className="cm-selection-top">
                                              <div className="cm-selection-identity">
                                                <span className="cm-avatar" aria-hidden="true">
                                                  {item.nickname.slice(0, 1)}
                                                </span>
                                                <div className="cm-selection-title-wrap">
                                                  <h4 className="cm-selection-name">
                                                    {item.nickname}
                                                  </h4>
                                                  <p className="cm-selection-meta">
                                                    {item.size === 1 ? "未组队" : "已有 2 人"}
                                                    {item.campus ? ` · ${item.campus}` : ""}
                                                    {item.major ? ` · ${item.major}` : ""}
                                                  </p>
                                                </div>
                                              </div>
                                              <div className="cm-selection-status-wrap">
                                                {isMutual ? (
                                                  <span className="cm-status-text is-mutual">
                                                    <CheckCircle2 size={15} aria-hidden="true" />
                                                    <span>对方已通过 · 已互选</span>
                                                  </span>
                                                ) : (
                                                  <span className="cm-status-text is-waiting">
                                                    <Clock size={14} aria-hidden="true" />
                                                    <span>
                                                      {isRowWithdrawing
                                                        ? "正在撤回意向…"
                                                        : "已选对方 · 对方暂未选择"}
                                                    </span>
                                                  </span>
                                                )}
                                              </div>
                                            </div>

                                            <div className="cm-selection-details">
                                              <span>
                                                <strong>优势方向：</strong>
                                                {item.directions.join("、") || "暂无明确方向"}
                                              </span>
                                              <span className="cm-detail-sep" aria-hidden="true">
                                                ·
                                              </span>
                                              <span>
                                                <strong>偏好分工：</strong>
                                                {item.roles.join("、") || "未填写"}
                                              </span>
                                            </div>

                                            {isMutual ? (
                                              <div
                                                className="cm-unlocked-contact"
                                                data-testid="unlocked-contact-card"
                                              >
                                                <div className="cm-unlocked-head">
                                                  <span className="cm-unlocked-kicker">
                                                    CONTACT UNLOCKED · 联系方式已开放
                                                  </span>
                                                  <button
                                                    type="button"
                                                    className="cm-inline-link"
                                                    onClick={onEditProfile}
                                                  >
                                                    管理我的授权
                                                  </button>
                                                </div>
                                                {item.wechat || item.email ? (
                                                  <div className="cm-contact-rows">
                                                    {item.wechat && (
                                                      <div className="cm-contact-item">
                                                        <span className="cm-contact-label">
                                                          <MessageSquare size={14} aria-hidden="true" />
                                                          <span>微信号</span>
                                                        </span>
                                                        <code className="cm-contact-val">
                                                          {item.wechat}
                                                        </code>
                                                        <button
                                                          type="button"
                                                          className="cm-copy-btn"
                                                          onClick={() =>
                                                            copyWechat(item.id, item.wechat!)
                                                          }
                                                        >
                                                          {copiedId === item.id ? (
                                                            <>
                                                              <Check size={13} aria-hidden="true" />
                                                              <span>已复制</span>
                                                            </>
                                                          ) : (
                                                            <>
                                                              <Copy size={13} aria-hidden="true" />
                                                              <span>复制微信号</span>
                                                            </>
                                                          )}
                                                        </button>
                                                      </div>
                                                    )}
                                                    {item.email && (
                                                      <div className="cm-contact-item">
                                                        <span className="cm-contact-label">
                                                          <Mail size={14} aria-hidden="true" />
                                                          <span>邮箱</span>
                                                        </span>
                                                        <a
                                                          className="cm-contact-link"
                                                          href={`mailto:${encodeURIComponent(
                                                            item.email,
                                                          ).replace(/%40/g, "@")}`}
                                                        >
                                                          {item.email}
                                                        </a>
                                                      </div>
                                                    )}
                                                  </div>
                                                ) : (
                                                  <p className="cm-section-note">
                                                    双方在个人资料中同意交换联系方式后将显示具体微信号与邮箱。
                                                  </p>
                                                )}
                                              </div>
                                            ) : (
                                              <div className="cm-waiting-foot">
                                                <button
                                                  type="button"
                                                  className={`cm-ghost-link cm-withdraw-btn${isRowWithdrawing ? " is-active" : ""}`}
                                                  disabled={busy || isRowWithdrawing}
                                                  onClick={() => update("unchoose", item.id)}
                                                  data-testid={`withdraw-btn-${item.id}`}
                                                >
                                                  <Undo2 size={13} aria-hidden="true" />
                                                  <span>{isRowWithdrawing ? "已撤回" : "撤回意向"}</span>
                                                </button>
                                              </div>
                                            )}
                                          </article>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {incomingSelections.length > 0 && (
                              <div className="cm-ledger-group cm-incoming-group">
                                <div className="cm-pool-head">
                                  <h3 className="cm-section-heading">向你发出组队意向</h3>
                                  <span className="cm-ledger-caption">
                                    以下成员已选择你，通过后将立即互选并开放联系方式
                                  </span>
                                </div>
                                <div className="cm-selection-list">
                                  {incomingSelections.map((peer) => (
                                    <article
                                      key={peer.id}
                                      className="cm-selection-row is-incoming"
                                      data-testid={`incoming-row-${peer.id}`}
                                    >
                                      <div className="cm-selection-top">
                                        <div className="cm-selection-identity">
                                          <span className="cm-avatar" aria-hidden="true">
                                            {peer.nickname.slice(0, 1)}
                                          </span>
                                          <div className="cm-selection-title-wrap">
                                            <h4 className="cm-selection-name">
                                              {peer.nickname}
                                            </h4>
                                            <p className="cm-selection-meta">
                                              {peer.size === 1 ? "未组队" : "已有 2 人"}
                                              {peer.campus ? ` · ${peer.campus}` : ""}
                                              {peer.major ? ` · ${peer.major}` : ""}
                                            </p>
                                          </div>
                                        </div>
                                        <div className="cm-selection-status-wrap">
                                          <span className="cm-status-text is-incoming">
                                            <UserCheck size={14} aria-hidden="true" />
                                            <span>对方已选择你</span>
                                          </span>
                                          <button
                                            type="button"
                                            className="cm-primary-btn cm-compact-btn"
                                            disabled={busy}
                                            onClick={() => update("choose", peer.id)}
                                          >
                                            <span>通过互选</span>
                                            <Check size={14} aria-hidden="true" />
                                          </button>
                                        </div>
                                      </div>
                                      <div className="cm-selection-details">
                                        <span>
                                          <strong>优势方向：</strong>
                                          {peer.directions.join("、") || "暂无明确方向"}
                                        </span>
                                        <span className="cm-detail-sep" aria-hidden="true">
                                          ·
                                        </span>
                                        <span>
                                          <strong>偏好分工：</strong>
                                          {peer.roles.join("、") || "未填写"}
                                        </span>
                                      </div>
                                    </article>
                                  ))}
                                </div>
                              </div>
                            )}

                            {Boolean(state.potentialTeammates?.length) && (
                              <div className="cm-ledger-group">
                                <div className="cm-pool-head">
                                  <h3 className="cm-section-heading">可一起组队</h3>
                                </div>
                                <p className="cm-section-note">
                                  你和以下成员已各自与同一人互选。你们也互选后，系统会自动组成三人队。
                                </p>
                                {state.potentialTeammates!.map((teammate) => (
                                  <div className="cm-potential-row" key={teammate.id}>
                                    <strong>{teammate.nickname}</strong>
                                    <button
                                      type="button"
                                      className="cm-secondary-btn"
                                      disabled={busy || Boolean(teammate.chosen)}
                                      onClick={() => update("choose", teammate.id)}
                                    >
                                      {teammate.chosen ? "已选择，等对方选择" : "选择"}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div
                            className="cm-candidates-panel"
                            data-testid="matching-candidates-panel"
                          >
                            <div className="cm-pool-head">
                              <h3 className="cm-section-heading">
                                推荐候选队友（当前匹配池 {candidates.length} 位可互选）
                              </h3>
                              {groupCount > 1 && (
                                <div className="cm-pager-controls">
                                  <button
                                    type="button"
                                    className="cm-pager-btn"
                                    aria-label="上一组候选成员"
                                    disabled={visibleGroup <= 0}
                                    onClick={() =>
                                      setCandidateGroup((prev) => Math.max(0, prev - 1))
                                    }
                                  >
                                    <ChevronLeft size={14} aria-hidden="true" />
                                  </button>
                                  <span className="cm-group-pager">
                                    第 {visibleGroup + 1} / {groupCount} 组
                                  </span>
                                  <button
                                    type="button"
                                    className="cm-pager-btn"
                                    aria-label="下一组候选成员"
                                    disabled={visibleGroup >= groupCount - 1}
                                    onClick={() =>
                                      setCandidateGroup((prev) =>
                                        Math.min(groupCount - 1, prev + 1),
                                      )
                                    }
                                  >
                                    <ChevronRight size={14} aria-hidden="true" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {state.candidates.length === 0 ? (
                              <p className="cm-section-note">
                                暂无符合条件的候选成员，你可以稍后刷新查看。
                              </p>
                            ) : (
                              <div
                                key={`cand-group-${visibleGroup}`}
                                className="cm-candidate-grid"
                              >
                                {visibleCandidates.map((candidate, idx) => {
                                  const isMutual = mutualIds.has(candidate.id);
                                  const isIncoming =
                                    Boolean(candidate.selectedMe) && !candidate.chosen;
                                  return (
                                    <article
                                      className={`cm-candidate-card cm-candidate-in${
                                        isMutual
                                          ? " is-mutual"
                                          : isIncoming
                                            ? " is-incoming"
                                            : ""
                                      }`}
                                      style={{ "--cm-i": idx } as CSSProperties}
                                      key={candidate.id}
                                    >
                                      <div>
                                        <div className="cm-candidate-head-line">
                                          <h4 className="cm-candidate-name">
                                            {candidate.nickname}
                                          </h4>
                                          {isMutual ? (
                                            <span className="cm-cand-state is-mutual">
                                              对方已通过
                                            </span>
                                          ) : isIncoming ? (
                                            <span className="cm-cand-state is-incoming">
                                              对方已选你
                                            </span>
                                          ) : candidate.chosen ? (
                                            <span className="cm-cand-state is-waiting">
                                              等待对方回应
                                            </span>
                                          ) : null}
                                        </div>
                                        <p className="cm-candidate-meta">
                                          {candidate.size === 1 ? "未组队" : "已有 2 人"} ·{" "}
                                          {candidate.campus || "校区未填写"}
                                          {candidate.major ? ` · ${candidate.major}` : ""}
                                        </p>
                                        <div className="cm-candidate-dl">
                                          <div>
                                            <strong>测评优势方向：</strong>
                                            {candidate.directions.join("、") ||
                                              "暂无明确方向"}
                                          </div>
                                          <div>
                                            <strong>偏好分工：</strong>
                                            {candidate.roles.join("、") || "未填写"}
                                          </div>
                                        </div>
                                      </div>

                                      {isMutual ? (
                                        <button
                                          type="button"
                                          className="cm-secondary-btn"
                                          onClick={() => setPoolTab("selections")}
                                        >
                                          <span>已互选 · 查看联系方式</span>
                                          <ArrowRight size={14} aria-hidden="true" />
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          className={
                                            candidate.chosen
                                              ? "cm-secondary-btn"
                                              : "cm-primary-btn"
                                          }
                                          disabled={busy || Boolean(candidate.chosen)}
                                          onClick={() => update("choose", candidate.id)}
                                        >
                                          {candidate.chosen
                                            ? "已选择 · 等待对方"
                                            : isIncoming
                                              ? "通过互选"
                                              : "选择该队友"}
                                        </button>
                                      )}
                                    </article>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </section>
                    )}
                </div>

                <div className="cm-stage-foot">
                  <span className="cm-foot-note">
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>双方互选并确认后，才交换联系方式</span>
                  </span>
                  <div className="cm-foot-actions">
                    {size === 3 ? (
                      <button
                        type="button"
                        className="cm-primary-btn"
                        disabled={busy || !state || !name.trim()}
                        onClick={() => update("create")}
                      >
                        <span>创建队伍</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="cm-primary-btn"
                        disabled={busy || !state}
                        onClick={() => update("join")}
                      >
                        <span>
                          {entry?.currentSize === size && !editingSize
                            ? "刷新候选"
                            : "进入匹配"}
                        </span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* In-Page Cancel Confirmation Dialog (replaces window.confirm) */}
      {cancelDialogOpen && (
        <div
          className="cm-modal-backdrop"
          onClick={() => setCancelDialogOpen(false)}
        >
          <div
            className="cm-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cm-cancel-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="cm-cancel-title" className="cm-modal-title">
              确认取消美赛报名？
            </h2>
            <p className="cm-modal-text">{cancelMessage}</p>
            <div className="cm-modal-actions">
              <button
                type="button"
                className="cm-secondary-btn"
                disabled={busy}
                onClick={() => setCancelDialogOpen(false)}
              >
                暂不取消
              </button>
              <button
                type="button"
                className="cm-danger-btn"
                disabled={busy}
                onClick={() => update("cancel")}
              >
                确认取消
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
