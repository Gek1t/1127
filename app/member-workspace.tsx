"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Compass,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { competitionInfo } from "./competition-guide";
import {
  computeWorkspaceSteps,
  formatMemberMeta,
  getTeamStatusMeta,
  WorkspaceStepId,
} from "../lib/member-workspace";
import { bindBidirectionalReveal } from "../lib/scroll-choreography";
import "./member-workspace.css";

export interface WorkspaceDirection {
  dimension: string;
  name: string;
  description: string;
}

export interface WorkspaceReport {
  summary: string;
  directions: WorkspaceDirection[];
  tasks: string[];
  notice: string;
  suggestion: string;
}

export interface WorkspaceTeamMember {
  id: string;
  nickname: string;
  major: string;
  grade: string;
  roles: string[];
}

export interface WorkspaceTeam {
  name: string;
  status: string;
  note?: string;
  members: WorkspaceTeamMember[];
  confirmations: string[];
}

export interface WorkspaceNotice {
  id: string;
  kind: string;
  title: string;
  content: string;
  [key: string]: unknown;
}

export interface WorkspaceMemberData {
  authenticated?: boolean;
  memberId?: string;
  profile?: {
    nickname?: string;
    major?: string;
    grade?: string;
    campus?: string;
    hours?: string;
    bio?: string;
  } | null;
  report?: WorkspaceReport | null;
  team?: WorkspaceTeam | null;
  events?: string[];
}

interface MemberWorkspaceProps {
  me: WorkspaceMemberData;
  visibleNotices: WorkspaceNotice[];
  memberTab: string;
  busy: boolean;
  eventLabel: (notice: WorkspaceNotice) => string;
  onTabChange: (tab: string) => void;
  onNavigate: (view: string) => void;
  onStartQuiz: () => void;
  onOpenNotice: (notice: WorkspaceNotice) => void;
  onChooseTeammate: (targetId: string, choice: string) => void;
  onAcceptTeam: () => Promise<void>;
  onDeclineTeam: () => void;
}

export default function MemberWorkspace({
  me,
  visibleNotices,
  memberTab,
  busy,
  eventLabel,
  onTabChange,
  onNavigate,
  onStartQuiz,
  onOpenNotice,
  onChooseTeammate,
  onAcceptTeam,
  onDeclineTeam,
}: MemberWorkspaceProps) {
  const pageRef = useRef<HTMLElement | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const hasProfile = Boolean(me.profile);
  const hasReport = Boolean(me.report);
  const hasTeam = Boolean(me.team);
  const teamApproved = me.team?.status === "approved";

  const progress = computeWorkspaceSteps({
    hasProfile,
    hasReport,
    hasTeam,
    teamApproved,
  });

  const metaParts = formatMemberMeta(me.profile);
  const teamStatus = getTeamStatusMeta(me.team?.status);
  const noticeCount = visibleNotices.length;

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current);
      }
    };
  }, []);

  const navigateWithTransition = (target: string) => {
    if (leaving) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      onNavigate(target);
      return;
    }
    setLeaving(true);
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null;
      onNavigate(target);
    }, 150);
  };

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    return bindBidirectionalReveal({
      root,
      motionClass: "mw-motion",
      revealSelector: "[data-mw-reveal]",
      revealedAttr: "data-mw-revealed",
      delayVar: "--mw-delay",
    });
  }, [memberTab, hasProfile, hasReport, hasTeam, noticeCount]);

  const handleStepClick = (stepId: WorkspaceStepId) => {
    if (!hasProfile) {
      navigateWithTransition("join");
      return;
    }
    if (stepId === "profile") {
      navigateWithTransition("join");
      return;
    }
    if (stepId === "assessment") {
      onTabChange("overview");
      return;
    }
    onTabChange("team");
  };

  const directions = me.report?.directions ?? [];
  const tasks = me.report?.tasks ?? [];
  const dimensionColsClass =
    directions.length <= 1 ? "cols-1" : directions.length === 2 ? "cols-2" : "";

  return (
    <section
      ref={pageRef}
      className={`mw-page${leaving ? " is-leaving" : ""}`}
      aria-label="我的工作台"
      data-testid="member-workspace"
    >
      <div className="mw-shell">
        {/* Left Sticky Rail: Matte Brushed Obsidian Identity Card + 01–04 Vertical Rail */}
        <aside className="mw-rail" aria-label="成员档案与进度">
          <div className="mw-id-card">
            <span className="mw-id-kicker">MY CLUB WORKSPACE</span>
            <h1 className="mw-id-title">
              {me.profile?.nickname
                ? `你好，${me.profile.nickname}。`
                : "你的下一步，从登记开始。"}
            </h1>

            {metaParts.length > 0 ? (
              <p className="mw-id-meta">
                {metaParts.map((part, idx) => (
                  <span key={part} className="mw-id-meta-item">
                    {idx > 0 && (
                      <span className="mw-id-sep" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span>{part}</span>
                  </span>
                ))}
              </p>
            ) : (
              <p className="mw-id-subtitle">
                登录并完成基本信息登记，即可保存测评与组队进度。
              </p>
            )}

            {hasProfile && (
              <p className="mw-id-subtitle">
                保留自己的节奏，找到适合的协作方式。
              </p>
            )}

            <div className="mw-id-actions">
              {hasProfile ? (
                <button
                  type="button"
                  className="mw-id-btn"
                  disabled={leaving}
                  onClick={() => navigateWithTransition("join")}
                >
                  <Settings2 size={15} aria-hidden="true" />
                  <span>编辑个人资料</span>
                </button>
              ) : !me.authenticated ? (
                <button
                  type="button"
                  className="mw-id-btn is-primary"
                  disabled={leaving}
                  onClick={() => navigateWithTransition("login")}
                >
                  <span>前往成员登录</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  className="mw-id-btn is-primary"
                  disabled={leaving}
                  onClick={() => navigateWithTransition("join")}
                >
                  <span>完成信息登记</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="mw-steps-card" aria-label="成员推进进度">
            <div className="mw-steps-head">
              <span className="mw-steps-title">推进进度</span>
              <span className="mw-steps-count">
                {String(progress.completedCount).padStart(2, "0")} / 04
              </span>
            </div>
            <ol className="mw-step-list">
              {progress.steps.map((step) => (
                <li
                  key={step.id}
                  className={`mw-step-item is-${step.state}`}
                >
                  <button
                    type="button"
                    className="mw-step-btn"
                    onClick={() => handleStepClick(step.id)}
                  >
                    <span className="mw-step-node" aria-hidden="true">
                      {step.state === "done" ? (
                        <Check size={15} strokeWidth={2.5} />
                      ) : (
                        step.index
                      )}
                    </span>
                    <span className="mw-step-label">{step.label}</span>
                    <span className="mw-step-state">{step.statusText}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </aside>

        {/* Right Primary Stage: Pure-White Architectural Sheet */}
        <div className="mw-stage">
          {!hasProfile ? (
            <div className="mw-panel">
              <div className="mw-empty-state">
                <span className="mw-empty-icon" aria-hidden="true">
                  <Compass size={22} />
                </span>
                <div className="mw-kicker-row">
                  <span>STEP 01</span>
                  <span className="mw-kicker-dot" aria-hidden="true">
                    ·
                  </span>
                  <span>成员资料登记</span>
                </div>
                <h2 className="mw-headline">先让我们认识你。</h2>
                <p className="mw-lead">
                  登记你的专业方向、可用时间与协作兴趣后，即可开启十题思维快照测评并参与竞赛组队。
                </p>
                <div className="mw-assess-actions">
                  <button
                    type="button"
                    className="mw-primary-btn"
                    onClick={() => onNavigate("join")}
                  >
                    <span>完成信息登记</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="mw-tabs" role="tablist" aria-label="工作台视图">
                {[
                  { key: "overview", label: "我的能力画像", count: null },
                  {
                    key: "team",
                    label: "我的队伍",
                    count: me.team ? me.team.members.length : null,
                  },
                  { key: "notices", label: "活动与通知", count: noticeCount },
                ].map((tab) => {
                  const active = memberTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`mw-tab${active ? " is-active" : ""}`}
                      onClick={() => onTabChange(tab.key)}
                    >
                      <span>{tab.label}</span>
                      {tab.count !== null && (
                        <span className="mw-tab-count">{tab.count}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {memberTab === "overview" && (
                <div className="mw-panel" key="panel-overview" role="tabpanel">
                  {me.report ? (
                    <>
                      <div className="mw-kicker-row">
                        <span>思维快照</span>
                        <span className="mw-kicker-dot" aria-hidden="true">
                          ·
                        </span>
                        <span>本次作答提示</span>
                      </div>
                      <h2 className="mw-headline">
                        {directions.length > 0
                          ? "发现你思考问题的切入点。"
                          : "用真实协作，继续认识自己。"}
                      </h2>
                      <p className="mw-lead">{me.report.summary}</p>

                      {directions.length > 0 && (
                        <div className={`mw-dimensions ${dimensionColsClass}`}>
                          {directions.map((d, idx) => (
                            <article
                              key={d.dimension}
                              className="mw-dim-col"
                              data-mw-reveal=""
                            >
                              <span className="mw-dim-index">
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                              <h3 className="mw-dim-name">{d.name}</h3>
                              <p className="mw-dim-desc">{d.description}</p>
                            </article>
                          ))}
                        </div>
                      )}

                      <div className="mw-report-bottom">
                        <div
                          className={`mw-bottom-columns${
                            tasks.length === 0 ? " single-col" : ""
                          }`}
                        >
                          {tasks.length > 0 && (
                            <div>
                              <h3 className="mw-subhead">可以尝试的任务</h3>
                              <ul className="mw-task-list">
                                {tasks.map((task) => (
                                  <li key={task} className="mw-task-item">
                                    {task}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          <div>
                            <h3 className="mw-subhead">下一次练习建议</h3>
                            <p className="mw-suggestion-text">
                              {me.report.suggestion}
                            </p>
                          </div>
                        </div>

                        <div className="mw-cta-group">
                          <button
                            type="button"
                            className="mw-primary-btn"
                            onClick={() => onNavigate("matching")}
                          >
                            <span>寻找互补的队友</span>
                            <ArrowRight size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="mw-footnote">
                        <ShieldCheck size={16} aria-hidden="true" />
                        <span>{me.report.notice}</span>
                      </div>
                    </>
                  ) : (
                    <div className="mw-assess-spread">
                      <div>
                        <div className="mw-kicker-row">
                          <span>思维快照</span>
                          <span className="mw-kicker-dot" aria-hidden="true">
                            ·
                          </span>
                          <span>十题测评</span>
                        </div>
                        <h2 className="mw-headline">
                          不考公式，看看你如何面对新问题。
                        </h2>
                        <p className="mw-lead">
                          从 100 道题中按五类各随机抽两道。题目涵盖逻辑推理、数字规律、图形矩阵、空间想象和综合推理。
                        </p>

                        <div className="mw-assess-points">
                          <span className="mw-assess-point">
                            <Check size={15} aria-hidden="true" />
                            <span>答题后仅展示方向提示</span>
                          </span>
                          <span className="mw-assess-point">
                            <Check size={15} aria-hidden="true" />
                            <span>已发出题目固定，刷新不换题</span>
                          </span>
                        </div>

                        <div className="mw-assess-actions">
                          <button
                            type="button"
                            className="mw-primary-btn"
                            disabled={busy}
                            onClick={onStartQuiz}
                          >
                            <span>开始 / 继续测评</span>
                            <ArrowUpRight size={16} aria-hidden="true" />
                          </button>
                        </div>

                        <p className="mw-assess-note">
                          答题期间，页面切到后台的次数与大致时长会记录，供主办方人工复核。返回页面时会有提示。
                        </p>
                      </div>

                      <div className="mw-assess-aside" aria-hidden="true">
                        <span className="mw-assess-num">10</span>
                        <span className="mw-assess-caption">
                          THINKING
                          <br />
                          PERSPECTIVES
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {memberTab === "team" && (
                <div className="mw-panel" key="panel-team" role="tabpanel">
                  {!me.team ? (
                    <div className="mw-empty-state">
                      <span className="mw-empty-icon" aria-hidden="true">
                        <Users size={22} />
                      </span>
                      <div className="mw-kicker-row">
                        <span>竞赛组队</span>
                        <span className="mw-kicker-dot" aria-hidden="true">
                          ·
                        </span>
                        <span>双向匹配</span>
                      </div>
                      <h2 className="mw-headline">查看竞赛组队</h2>
                      <p className="mw-lead">
                        进入比赛后选择队伍人数，即可开始匹配能力互补的参赛伙伴。
                      </p>
                      <div className="mw-assess-actions">
                        <button
                          type="button"
                          className="mw-primary-btn"
                          onClick={() => onNavigate("matching")}
                        >
                          <span>寻找候选队友</span>
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className={`mw-team-status is-${teamStatus.tone}`}>
                        <span>{teamStatus.label}</span>
                      </div>
                      <h2 className="mw-headline">{me.team.name}</h2>
                      <p className="mw-lead">
                        {me.team.note ||
                          "请先了解伙伴的投入计划，再决定是否加入。"}
                      </p>

                      <div className="mw-roster">
                        {me.team.members.map((m) => {
                          const confirmed = me.team!.confirmations.includes(m.id);
                          const isSelf = m.id === me.memberId;
                          return (
                            <div
                              className="mw-roster-row"
                              key={m.id}
                              data-mw-reveal=""
                            >
                              <span className="mw-avatar" aria-hidden="true">
                                {m.nickname.slice(0, 1)}
                              </span>
                              <div>
                                <h3 className="mw-member-name">
                                  {m.nickname}
                                  {isSelf ? "（你）" : ""}
                                </h3>
                                <p className="mw-member-meta">
                                  {m.major} · {m.grade}
                                  {m.roles.length > 0
                                    ? ` · ${m.roles.join("、")}`
                                    : ""}
                                </p>
                              </div>
                              <div className="mw-roster-right">
                                <span
                                  className={`mw-confirm-label${
                                    confirmed ? " is-confirmed" : ""
                                  }`}
                                >
                                  {confirmed ? "本人已确认" : "等待确认"}
                                </span>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    className="mw-text-action"
                                    disabled={busy}
                                    onClick={() =>
                                      onChooseTeammate(m.id, "interested")
                                    }
                                  >
                                    同意与其建立联系
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {me.team.status === "proposed" &&
                        me.memberId &&
                        !me.team.confirmations.includes(me.memberId) && (
                          <div className="mw-team-actions">
                            <button
                              type="button"
                              className="mw-primary-btn"
                              disabled={busy}
                              onClick={onAcceptTeam}
                            >
                              <span>我确认加入这支队伍</span>
                              <Check size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="mw-secondary-btn"
                              disabled={busy}
                              onClick={onDeclineTeam}
                            >
                              暂不接受
                            </button>
                          </div>
                        )}

                      <div className="mw-team-footer">
                        <p className="mw-team-fine">
                          本人确认不代替主办方审核。联系方式仍仅在双方选择建立联系、且双方均同意交换后开放。
                        </p>
                        <button
                          type="button"
                          className="mw-text-action"
                          onClick={() => onNavigate("matching")}
                        >
                          <span>查看已建立的双向联系</span>
                          <ArrowRight size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {memberTab === "notices" && (
                <div className="mw-panel" key="panel-notices" role="tabpanel">
                  <div className="mw-notices-head">
                    <div>
                      <div className="mw-kicker-row">
                        <span>社团动态</span>
                        <span className="mw-kicker-dot" aria-hidden="true">
                          ·
                        </span>
                        <span>共 {noticeCount} 条可见通知</span>
                      </div>
                      <h2 className="mw-headline">活动与通知</h2>
                    </div>
                  </div>

                  {visibleNotices.length > 0 ? (
                    <div className="mw-notice-list">
                      {visibleNotices.map((n) => {
                        const info =
                          n.kind === "competition"
                            ? competitionInfo(n as never)
                            : null;
                        const joined = me.events?.includes(n.id);
                        return (
                          <button
                            type="button"
                            className="mw-notice-row"
                            key={n.id}
                            data-mw-reveal=""
                            onClick={() => onOpenNotice(n)}
                          >
                            <div>
                              <div className="mw-notice-meta">
                                <span>{eventLabel(n)}</span>
                                {n.kind === "competition" && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span title={info?.difficultyReason}>
                                      难度参考：
                                      {info?.difficulty
                                        ? `${info.difficulty}/5`
                                        : "待评估"}
                                    </span>
                                  </>
                                )}
                                {joined && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="mw-notice-joined">
                                      已登记参与
                                    </span>
                                  </>
                                )}
                              </div>
                              <h3 className="mw-notice-title">{n.title}</h3>
                              <p className="mw-notice-excerpt">
                                {n.content.slice(0, 150)}
                              </p>
                            </div>
                            <ArrowUpRight
                              size={18}
                              className="mw-notice-arrow"
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mw-empty-state">
                      <p className="mw-lead">主办方尚未发布通知。</p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
