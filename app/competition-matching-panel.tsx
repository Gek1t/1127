"use client";

import { CSSProperties, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { clubApi } from "./club-admin";
import {
  TEAM_SIZE_OPTIONS,
  TransitionDirection,
  computePoolProgress,
  isMcmCompetition,
  paginateCandidates,
  resolveMatchingStage,
  resolveTransitionDirection,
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
    campus: string | null;
    major: string | null;
    roles: string[];
    directions: string[];
  }[];
  mutualMatches?: { id: string; nickname: string }[];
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
    paginateCandidates(candidates, candidateGroup, 2);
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
  }, [stageKey, candidateCount, visibleGroup, complete]);

  async function update(
    action: "join" | "create" | "choose" | "confirm" | "leave" | "cancel" | "refresh",
    target?: string,
  ) {
    setBusy(true);
    setError("");
    try {
      const refreshingCandidates =
        action === "join" && state?.entry?.currentSize === size;
      const next: MatchState = await (action === "refresh" || refreshingCandidates
        ? clubApi(path)
        : clubApi(path, "POST", {
            action,
            size,
            name,
            target,
            teamId: state?.entry?.teamId,
          }));
      const nextStage = resolveMatchingStage({
        authenticated,
        competition,
        hasTeam: Boolean(next.entry?.teamId),
      });
      if (nextStage !== stage) {
        setNavDirection(resolveTransitionDirection(stage, nextStage));
      }
      setState(next);
      if (action === "join") {
        const groups = Math.max(1, Math.ceil(next.candidates.length / 2));
        setCandidateGroup(refreshingCandidates ? (visibleGroup + 1) % groups : 0);
      }
      if (action === "cancel") {
        setCancelDialogOpen(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "暂时无法完成操作");
    } finally {
      setBusy(false);
    }
  }

  const pool = computePoolProgress(state?.completed ?? 0, 10);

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
    setSize(1);
    setName("");
  };

  const handleBackToCatalog = () => {
    setNavDirection(resolveTransitionDirection(stage, "catalog"));
    setCompetition("");
    setState(null);
    setLoadedPath("");
    setCandidateGroup(0);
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

                  <div
                    className="cm-step-kicker cm-item-in"
                    style={{ "--cm-i": 0 } as CSSProperties}
                  >
                    <span className="cm-step-code">STEP 01</span>
                    <span className="cm-step-dot" aria-hidden="true">
                      ·
                    </span>
                    <span>队伍现有人数（包含你本人）</span>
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

                  {mutualMatches.length > 0 && (
                    <section
                      className="cm-pool-section"
                      aria-label="已互选"
                      data-cm-reveal=""
                    >
                      <div className="cm-pool-head">
                        <h3 className="cm-section-heading">
                          已与 {mutualMatches.length} 人互选
                        </h3>
                      </div>
                      <div className="cm-mutual-names">
                        {mutualMatches.map((match) => (
                          <span key={match.id}>{match.nickname}</span>
                        ))}
                      </div>
                      <p className="cm-section-note">
                        三名单人参赛者两两互选后，系统会自动组队。
                      </p>
                    </section>
                  )}

                  {size !== 3 &&
                    entry?.currentSize === size &&
                    state &&
                    pool.unlocked && (
                      <>
                        {Boolean(state.potentialTeammates?.length) && (
                          <section
                            className="cm-pool-section"
                            aria-label="可一起组队"
                            data-cm-reveal=""
                          >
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
                          </section>
                        )}

                        <section
                          className="cm-pool-section"
                          aria-label="候选成员"
                          data-cm-reveal=""
                        >
                          <div className="cm-pool-head">
                            <h3 className="cm-section-heading">推荐候选队友</h3>
                            {groupCount > 1 && (
                              <span className="cm-group-pager">
                                第 {visibleGroup + 1} / {groupCount} 组
                              </span>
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
                              {visibleCandidates.map((candidate, idx) => (
                                <article
                                  className="cm-candidate-card cm-candidate-in"
                                  style={{ "--cm-i": idx } as CSSProperties}
                                  key={candidate.id}
                                >
                                  <div>
                                    <h4 className="cm-candidate-name">
                                      {candidate.nickname}
                                    </h4>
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

                                  <button
                                    type="button"
                                    className={
                                      mutualIds.has(candidate.id) || candidate.chosen
                                        ? "cm-secondary-btn"
                                        : "cm-primary-btn"
                                    }
                                    disabled={busy || Boolean(candidate.chosen)}
                                    onClick={() => update("choose", candidate.id)}
                                  >
                                    {mutualIds.has(candidate.id)
                                      ? "已互选"
                                      : candidate.chosen
                                        ? "已选择"
                                        : "选择该队友"}
                                  </button>
                                </article>
                              ))}
                            </div>
                          )}
                        </section>
                      </>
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
                          {entry?.currentSize === size ? "刷新候选" : "进入匹配"}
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
