"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { prefetchSurveysWorkspace } from "../lib/surveys-cache";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  MapPin,
  Users,
  X,
} from "lucide-react";
import CompetitionCategoryFilter from "./competition-category-filter";
import { competitionCategoryLabel, competitionTags } from "./competition-categories";
import { competitionDateLabel, competitionInfo } from "./competition-guide";
import {
  ACTIVITY_SUB_TABS,
  ClubNoticeLike,
  EventTabKey,
  EventsMode,
  FanDeckCard,
  buildActivityDeck,
  buildCompetitionDeck,
  countActivityNotices,
  countNoticesByTab,
  extractDateBadge,
  extractNoticeSummary,
  parseDifficultyLevel,
  resolveEventsMode,
} from "./events-utils";
import {
  buildEventsFeedTransitionKey,
  computeFanCardDealTransform,
  computeSlidingTabPill,
  getEventRowStaggerMs,
  getFanDealDelayMs,
  type SlidingTabPillState,
} from "./events-motion";
import {
  bindBidirectionalReveal,
  computeOpeningParallax,
  computeScrollProgress,
} from "../lib/scroll-choreography";
import "./events-hub.css";

interface EventsHubProps {
  visibleNotices: ClubNoticeLike[];
  competitionNotices: ClubNoticeLike[];
  filteredEventNotices: ClubNoticeLike[];
  filter: string;
  onFilterChange: (next: string) => void;
  competitionCategory: string;
  onCompetitionCategoryChange: (next: string) => void;
  eventSearch: string;
  onEventSearchChange: (next: string) => void;
  authenticated: boolean;
  admin: boolean;
  joinedEventIds?: string[];
  eventLabel: (notice: ClubNoticeLike) => string | undefined;
  onOpenNotice: (notice: ClubNoticeLike) => void;
  onNavigate: (view: string) => void;
}

const COMPETITION_TRACK_PREVIEW = [
  "软件与算法 · 蓝桥杯、华为 ICT 编程与算子赛道",
  "人工智能 · 昇腾 AI 算子、智能车视觉与决策",
  "电子与芯片 · 全国电赛 TI 杯、集创赛与嵌入式芯片",
  "机器人与智能车 · ROBOCON、智能汽车竞赛",
  "数学建模 · MCM / ICM 2027 互补匹配与实训",
  "物联网与工程实践 · 机械数字孪生、光电与节能减排",
];

function DifficultyBars({ min, max }: { min: number; max: number }) {
  return (
    <span className="ed-ev-diff-bars" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((step) => {
        const isBase = step <= min;
        const isRange = step > min && step <= max;
        return (
          <span
            key={step}
            className={`ed-ev-diff-seg${isBase ? " active" : isRange ? " range" : ""}`}
            style={{ "--seg-idx": step - 1 } as CSSProperties}
          />
        );
      })}
    </span>
  );
}

export default function EventsHub({
  visibleNotices,
  competitionNotices,
  filteredEventNotices,
  filter,
  onFilterChange,
  competitionCategory,
  onCompetitionCategoryChange,
  eventSearch,
  onEventSearchChange,
  authenticated,
  admin,
  joinedEventIds = [],
  eventLabel,
  onOpenNotice,
  onNavigate,
}: EventsHubProps) {
  const mode: EventsMode = resolveEventsMode(filter);
  const canViewCompetitions = authenticated || admin;
  const isCompetitionMode = mode === "competition";
  const isCompetitionLocked = isCompetitionMode && !canViewCompetitions;

  // Remember the user's last non-competition sub-tab when toggling Daylight ⇄ Obsidian
  const pageRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const lastActivityFilterRef = useRef<string>("all");
  const dispatchRef = useRef<HTMLElement | null>(null);
  const activityTabsRef = useRef<HTMLDivElement | null>(null);
  const activityTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Separate active card index per mode so Daylight defaults to center card (2) and Obsidian defaults to card (2)
  const [activityIndex, setActivityIndex] = useState(2);
  const [competitionIndex, setCompetitionIndex] = useState(2);
  const [beamKey, setBeamKey] = useState(0);
  const [deckDealt, setDeckDealt] = useState(false);
  const [deckDealing, setDeckDealing] = useState(true);
  const [tabPill, setTabPill] = useState<SlidingTabPillState>({
    left: 0,
    width: 0,
    visible: false,
  });

  // Sync last activity filter
  useEffect(() => {
    if (filter !== "competition") {
      lastActivityFilterRef.current = filter;
    }
  }, [filter]);

  // Kinetic Fan Deal-Out Choreography on mount & mode switch (StrictMode-safe)
  useEffect(() => {
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setDeckDealt(true);
      });
    });

    const settleTimer = window.setTimeout(() => {
      setDeckDealing(false);
    }, 680);

    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      window.clearTimeout(settleTimer);
    };
  }, [mode]);

  // Synchronize global header & page surface with Obsidian Dark Mode in Competition Mode
  useEffect(() => {
    if (isCompetitionMode) {
      document.documentElement.dataset.edTheater = "dark";
    } else {
      delete document.documentElement.dataset.edTheater;
    }
    return () => {
      delete document.documentElement.dataset.edTheater;
    };
  }, [isCompetitionMode]);

  const counts = useMemo(() => countNoticesByTab(visibleNotices), [visibleNotices]);
  const totalActivities = useMemo(
    () => countActivityNotices(visibleNotices),
    [visibleNotices],
  );

  // Sync sliding ink pill inside Daylight Activity sub-tabs
  useLayoutEffect(() => {
    if (isCompetitionMode) return;
    const syncTabPill = () => {
      const container = activityTabsRef.current;
      const activeKey =
        ACTIVITY_SUB_TABS.some((t) => t.key === filter) ? filter : "all";
      const activeBtn = activityTabRefs.current[activeKey];
      if (!container || !activeBtn) {
        setTabPill({ left: 0, width: 0, visible: false });
        return;
      }
      const next = computeSlidingTabPill(
        { left: activeBtn.offsetLeft, width: activeBtn.offsetWidth },
        container.scrollWidth,
      );
      setTabPill((prev) =>
        prev.left === next.left &&
        prev.width === next.width &&
        prev.visible === next.visible
          ? prev
          : next,
      );
    };

    syncTabPill();
    const container = activityTabsRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(syncTabPill);
    ro.observe(container);
    return () => ro.disconnect();
  }, [filter, isCompetitionMode, totalActivities]);

  // Activity mode should never mix competition notices into the "all" feed
  const displayedNotices = useMemo(() => {
    if (isCompetitionMode) return filteredEventNotices;
    return filteredEventNotices.filter((item) => item.kind !== "competition");
  }, [filteredEventNotices, isCompetitionMode]);

  const feedTransitionKey = useMemo(
    () =>
      buildEventsFeedTransitionKey({
        mode,
        filter,
        competitionCategory,
        search: eventSearch,
      }),
    [mode, filter, competitionCategory, eventSearch],
  );

  const displayedCount = displayedNotices.length;

  // Continuous 60fps top scroll progress bar + opening-stage parallax & depth recession
  useEffect(() => {
    const pageEl = pageRef.current;
    if (!pageEl) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;

    const applyScrollMotion = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const progress = computeScrollProgress(
        scrollY,
        document.documentElement.scrollHeight,
        window.innerHeight,
      );
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }

      const parallax = computeOpeningParallax(scrollY, 480, reducedMotion);
      pageEl.style.setProperty("--ev-stage-opacity", `${parallax.stageOpacity}`);
      pageEl.style.setProperty("--ev-stage-scale", `${parallax.stageScale}`);
      pageEl.style.setProperty("--ev-copy-y", `${parallax.copyShiftY}px`);
      pageEl.style.setProperty("--ev-deck-y", `${parallax.visualShiftY}px`);
      pageEl.style.setProperty("--ev-glow-y", `${parallax.glowShiftY}px`);
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyScrollMotion);
      }
    };

    applyScrollMotion();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [mode, displayedCount]);

  // Bidirectional scroll-triggered editorial reveal choreography for controls, rows, gate & empty state
  useEffect(() => {
    const root = dispatchRef.current;
    if (!root) return;

    return bindBidirectionalReveal({
      root,
      motionClass: "ed-ev-scroll-motion",
      revealSelector: "[data-ev-reveal]",
      revealedAttr: "data-ev-revealed",
      delayVar: "--ev-reveal-delay",
      fixedDelayAttr: "data-ev-delay-fixed",
      enterRatio: 0.94,
      topEnterRatio: 0.04,
      resetBufferPx: 24,
    });
  }, [feedTransitionKey, isCompetitionLocked, displayedCount]);

  const activityDeck = useMemo(
    () => buildActivityDeck(visibleNotices, eventLabel),
    [visibleNotices, eventLabel],
  );

  const competitionDeck = useMemo(
    () => buildCompetitionDeck(competitionNotices, canViewCompetitions),
    [competitionNotices, canViewCompetitions],
  );

  const deck = isCompetitionMode ? competitionDeck : activityDeck;
  const activeIndex = isCompetitionMode ? competitionIndex : activityIndex;
  const setActiveIndex = isCompetitionMode ? setCompetitionIndex : setActivityIndex;

  const switchMode = (target: EventsMode) => {
    if (target === mode) return;
    setBeamKey((k) => k + 1);
    setDeckDealt(false);
    setDeckDealing(true);
    onEventSearchChange("");
    if (target === "competition") {
      onFilterChange("competition");
    } else {
      onFilterChange(lastActivityFilterRef.current || "all");
    }
    if (typeof window !== "undefined" && window.scrollY > 100) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const executeCardAction = (card: FanDeckCard) => {
    const { action } = card;
    if (action.type === "notice") {
      onOpenNotice(action.notice);
      return;
    }
    if (action.type === "navigate") {
      onNavigate(action.view);
      return;
    }
    if (action.type === "external") {
      window.location.assign(action.href);
      return;
    }
    if (action.type === "tab") {
      onEventSearchChange("");
      onFilterChange(action.tab);
      dispatchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (action.type === "category") {
      if (!canViewCompetitions) {
        onNavigate("login");
        return;
      }
      onCompetitionCategoryChange(action.category);
      dispatchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleCardClick = (card: FanDeckCard, index: number) => {
    if (index !== activeIndex) {
      setActiveIndex(index);
      return;
    }
    executeCardAction(card);
  };

  const stepDeck = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + deck.length) % deck.length);
  };

  const resetFilters = () => {
    onEventSearchChange("");
    onCompetitionCategoryChange("all");
  };

  const activeSubTab =
    ACTIVITY_SUB_TABS.find((t) => t.key === filter) ?? ACTIVITY_SUB_TABS[0];

  return (
    <div ref={pageRef} className="ed-ev-page" data-mode={mode}>
      <div
        ref={progressBarRef}
        className="ed-scroll-progress"
        aria-hidden="true"
        style={{ transform: "scaleX(0)" }}
      />
      {/* Subtle 2px optical sweep beam on mode change */}
      {beamKey > 0 && (
        <div key={beamKey} className="ed-ev-sweep-beam active" aria-hidden="true" />
      )}
      <div className="ed-ev-stage-glow" aria-hidden="true" />

      {/* 1. Centered Editorial Stage + 3D Kinetic Fan Deck */}
      <section className="ed-ev-stage" aria-labelledby="ed-ev-heading">
        <div className="ed-ev-container">
          <header key={mode} className="ed-ev-stage-head">
            <p className="ed-ev-kicker">
              {isCompetitionMode
                ? "全年竞赛 · OBSIDIAN DISPATCH"
                : "社团活动 · DAYLIGHT CHRONICLE"}
            </p>
            <h1 id="ed-ev-heading" className="ed-ev-title">
              <span className="ed-ev-title-mask">
                <span className="ed-ev-title-inner">
                  {isCompetitionMode
                    ? "全年赛事日历，与并肩上场的赛道。"
                    : "工作坊、实训，与一起动手的现场。"}
                </span>
              </span>
            </h1>
            <p className="ed-ev-deck">
              {isCompetitionMode
                ? "按近期截止节点与 1–5 级参考难度排布 2026–2027 全年重点赛事。"
                : "统一汇总动手工作坊、美赛实训、往期复盘资料与社团公开通知。"}
            </p>
          </header>

          {/* 3D Perspective Kinetic Fan Deck with Left / Right Flanking Steppers */}
          <div className="ed-ev-fan-stage">
            <button
              type="button"
              className="ed-ev-deck-step prev"
              aria-label="上一张卡片"
              onClick={() => stepDeck(-1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>

            <div
              className="ed-ev-fan-viewport"
              role="region"
              aria-label={isCompetitionMode ? "竞赛方向扇形卡片" : "社团活动扇形卡片"}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  stepDeck(-1);
                } else if (e.key === "ArrowRight") {
                  e.preventDefault();
                  stepDeck(1);
                }
              }}
            >
              {deck.map((card, index) => {
                const tf = computeFanCardDealTransform(
                  index,
                  activeIndex,
                  deck.length,
                  deckDealt,
                );
                const isActive = index === activeIndex;
                const dealDelay = getFanDealDelayMs(Math.abs(tf.offset), deckDealing);

                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`ed-ev-fan-card${isActive ? " is-active" : ""}${deckDealing ? " is-dealing" : ""}`}
                    data-accent={card.accent || "cobalt"}
                    data-card-index={index}
                    aria-current={isActive ? "true" : undefined}
                    style={{
                      transform: `translate3d(${tf.translateX}px, ${tf.translateY}px, 0) rotate(${tf.rotateZ}deg) scale(${tf.scale})`,
                      opacity: tf.opacity,
                      zIndex: tf.zIndex,
                      transitionDelay: dealDelay > 0 ? `${dealDelay}ms` : undefined,
                    }}
                    onClick={() => handleCardClick(card, index)}
                  >
                    <div className="ed-ev-fan-top">
                      <div className="ed-ev-fan-meta">
                        <span className="ed-ev-fan-kicker">{card.kicker}</span>
                        <span className="ed-ev-fan-date">{card.dateLabel}</span>
                      </div>
                      <h2 className="ed-ev-fan-title">{card.title}</h2>
                      <p className="ed-ev-fan-sub">{card.subtitle}</p>
                      {card.difficulty && (
                        <div className="ed-ev-fan-diff">
                          <span>难度 {card.difficulty.label}</span>
                          <DifficultyBars
                            min={card.difficulty.min}
                            max={card.difficulty.max}
                          />
                        </div>
                      )}
                    </div>

                    <div className="ed-ev-fan-foot">
                      <span>{card.footerLabel}</span>
                      <ArrowUpRight
                        size={15}
                        className="ed-ev-fan-arrow"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="ed-ev-deck-step next"
              aria-label="下一张卡片"
              onClick={() => stepDeck(1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>

          {/* Centered Dual-Mode Switch */}
          <div className="ed-ev-dock">
            <div
              className="ed-ev-mode-switch"
              role="tablist"
              aria-label="切换社团活动与竞赛专区"
              data-active={mode}
            >
              <span className="ed-ev-mode-thumb" aria-hidden="true" />
              <button
                type="button"
                role="tab"
                aria-selected={!isCompetitionMode}
                className={`ed-ev-mode-btn${!isCompetitionMode ? " active" : ""}`}
                onClick={() => switchMode("activity")}
              >
                <span>社团活动</span>
                {totalActivities > 0 && (
                  <span className="ed-ev-mode-badge">{totalActivities}</span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isCompetitionMode}
                className={`ed-ev-mode-btn${isCompetitionMode ? " active" : ""}`}
                onClick={() => switchMode("competition")}
              >
                <span>竞赛专区</span>
                {canViewCompetitions ? (
                  competitionNotices.length > 0 ? (
                    <span className="ed-ev-mode-badge">{competitionNotices.length}</span>
                  ) : null
                ) : (
                  <LockKeyhole size={13} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Mode-Specific Controls & Dispatch Feed */}
      <section
        className="ed-ev-container ed-ev-dispatch-section"
        ref={dispatchRef}
        aria-label={isCompetitionMode ? "全年竞赛目录" : "社团活动动态目录"}
      >
        <span
          className="ed-ev-dispatch-beam"
          aria-hidden="true"
          data-ev-reveal="scale-x"
          data-ev-delay-fixed="true"
        />
        {/* Daylight Activity Sub-Tabs + Search */}
        {!isCompetitionMode && (
          <div className="ed-ev-controls" data-ev-reveal="up" data-ev-delay-fixed="true">
            <div
              ref={activityTabsRef}
              className={`ed-ev-tabs-scroll${tabPill.visible ? " has-indicator" : ""}`}
              role="tablist"
              aria-label="社团活动分类"
            >
              <span
                className="ed-ev-tab-indicator"
                aria-hidden="true"
                style={{
                  transform: `translate3d(${tabPill.left}px, 0, 0)`,
                  width: `${tabPill.width}px`,
                  opacity: tabPill.visible ? 1 : 0,
                }}
              />
              {ACTIVITY_SUB_TABS.map((tab) => {
                const isActive = filter === tab.key;
                const tabCount =
                  tab.key === "all" ? totalActivities : counts[tab.key as EventTabKey];
                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      activityTabRefs.current[tab.key] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`ed-ev-tab${isActive ? " active" : ""}`}
                    onClick={() => {
                      onFilterChange(tab.key);
                      onEventSearchChange("");
                    }}
                  >
                    <span>{tab.label}</span>
                    {tabCount > 0 && <span className="ed-ev-tab-count">{tabCount}</span>}
                  </button>
                );
              })}
            </div>

            <div className="ed-ev-search-bar">
              <div className="ed-ev-search-field">
                <span className="ed-ev-search-slash" aria-hidden="true">
                  /
                </span>
                <label htmlFor="ed-ev-search-input" className="ed-sr-only">
                  搜索当前分类的通知
                </label>
                <input
                  id="ed-ev-search-input"
                  type="search"
                  value={eventSearch}
                  onChange={(e) => onEventSearchChange(e.target.value)}
                  placeholder="按活动主题、培训内容、地点或关键词检索…"
                />
                {eventSearch && (
                  <button
                    type="button"
                    className="ed-ev-search-clear-icon"
                    aria-label="清空搜索关键词"
                    onClick={() => onEventSearchChange("")}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="ed-ev-search-meta">
                <span role="status" aria-live="polite">
                  {activeSubTab.label} · 共 {displayedNotices.length} 条
                </span>
                {eventSearch && (
                  <button
                    type="button"
                    className="ed-ev-reset-link"
                    onClick={resetFilters}
                  >
                    清除筛选
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Dark Competition Mode: Unauthenticated Member Gate */}
        {isCompetitionLocked && (
          <div
            className="ed-ev-gate"
            role="region"
            aria-labelledby="ed-ev-gate-heading"
            data-ev-reveal="scale"
            data-ev-delay-fixed="true"
          >
            <div className="ed-ev-gate-main">
              <div>
                <p className="ed-ev-gate-kicker">
                  <LockKeyhole size={14} aria-hidden="true" />
                  <span>成员专属赛事目录 · MEMBER ACCESS</span>
                </p>
                <h2 id="ed-ev-gate-heading">登录后解锁完整全年竞赛信息</h2>
                <p>
                  社团整理的 2026–2027 竞赛时间轴、各赛道报名截止节点、参赛资格细则、1–5
                  级难度参考评估与官方入口核对仅面向已登录成员开放。
                </p>
              </div>
              <div className="ed-ev-gate-actions">
                <button
                  type="button"
                  className="ed-ev-btn-cobalt"
                  onClick={() => onNavigate("login")}
                >
                  <span>成员登录</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="ed-ev-btn-ghost"
                  onClick={() => onNavigate("recruitment")}
                >
                  <span>了解入会方式与招新咨询</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="ed-ev-gate-side">
              <p className="ed-ev-gate-side-title">覆盖学科方向与重点赛道</p>
              <ul className="ed-ev-gate-tracks">
                {COMPETITION_TRACK_PREVIEW.map((track, idx) => (
                  <li
                    key={track}
                    data-ev-reveal="up"
                    data-ev-delay-fixed="true"
                    style={
                      {
                        "--track-idx": idx,
                        "--ev-reveal-delay": `${90 + idx * 55}ms`,
                      } as CSSProperties
                    }
                  >
                    <span>{String(idx + 1).padStart(2, "0")}</span>
                    <div>{track}</div>
                  </li>
                ))}
              </ul>
              <p className="ed-ev-gate-note">
                每项赛事均标注核对日期与往届参考说明，本校选拔安排由社团统一同步。
              </p>
            </div>
          </div>
        )}

        {/* Dark Competition Mode: Authenticated Filters & Search */}
        {isCompetitionMode && canViewCompetitions && (
          <>
            <div className="ed-ev-cat-wrap" data-ev-reveal="up" data-ev-delay-fixed="true">
              <CompetitionCategoryFilter
                notices={competitionNotices}
                selected={competitionCategory}
                onChange={onCompetitionCategoryChange}
              />
            </div>

            <div
              className="ed-ev-controls"
              data-ev-reveal="up"
              data-ev-delay-fixed="true"
              style={{ "--ev-reveal-delay": "70ms" } as CSSProperties}
            >
              <div className="ed-ev-search-bar">
                <div className="ed-ev-search-field">
                  <span className="ed-ev-search-slash" aria-hidden="true">
                    /
                  </span>
                  <label htmlFor="ed-ev-comp-search" className="ed-sr-only">
                    搜索当前分类的通知
                  </label>
                  <input
                    id="ed-ev-comp-search"
                    type="search"
                    value={eventSearch}
                    onChange={(e) => onEventSearchChange(e.target.value)}
                    placeholder="按赛事名称、赛道关键词或学科方向检索…"
                  />
                  {eventSearch && (
                    <button
                      type="button"
                      className="ed-ev-search-clear-icon"
                      aria-label="清空搜索关键词"
                      onClick={() => onEventSearchChange("")}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="ed-ev-search-meta">
                  <span role="status" aria-live="polite">
                    全年竞赛 · 共 {displayedNotices.length} 项
                  </span>
                  {(eventSearch || competitionCategory !== "all") && (
                    <button
                      type="button"
                      className="ed-ev-reset-link"
                      onClick={resetFilters}
                    >
                      清除筛选
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div
              className="ed-ev-comp-legend"
              data-ev-reveal="up"
              data-ev-delay-fixed="true"
              style={{ "--ev-reveal-delay": "120ms" } as CSSProperties}
            >
              <p>
                按近期关键节点从早到晚排列；已过节点置后，日期未确认的放在最后，预计月份与确切日期分别标明。难度为社团参考评估，区间表示赛道差异，不代表获奖概率。
              </p>
              <span className="ed-ev-comp-legend-scale">
                1 基础 · 2 较易 · 3 中等 · 4 较高 · 5 高
              </span>
            </div>
          </>
        )}

        {/* 3. Museum Ledger Dispatch Feed */}
        {!isCompetitionLocked && displayedNotices.length > 0 && (
          <div key={feedTransitionKey} className="ed-ev-feed">
            {displayedNotices.map((item, idx) => {
              const dateBadge = extractDateBadge(item);
              const compMeta = competitionInfo(item);
              const diff = parseDifficultyLevel(compMeta?.difficulty);
              const subjectLabels =
                item.kind === "competition"
                  ? competitionTags(item).map(competitionCategoryLabel)
                  : [];
              const summary = extractNoticeSummary(item);
              const isJoined = !!item.id && joinedEventIds.includes(item.id);
              const kindName = eventLabel(item) || "社团动态";

              return (
                <button
                  key={item.id || item.title}
                  type="button"
                  className="ed-ev-row"
                  data-ev-reveal="row"
                  style={
                    {
                      "--ev-row-delay": `${getEventRowStaggerMs(idx)}ms`,
                    } as CSSProperties
                  }
                  onClick={() => onOpenNotice(item)}
                >
                  <div className="ed-ev-row-date">
                    <span
                      className={`ed-ev-date-primary${dateBadge.isUrgent ? " urgent" : ""}`}
                    >
                      {dateBadge.primary}
                    </span>
                    <span className="ed-ev-date-secondary">{dateBadge.secondary}</span>
                    <span className="ed-ev-kind-text" data-kind={item.kind || "notice"}>
                      {kindName}
                    </span>
                  </div>

                  <div className="ed-ev-row-body">
                    {item.kind === "competition" && (subjectLabels.length > 0 || diff) && (
                      <div className="ed-ev-row-kicker">
                        {subjectLabels.length > 0 && (
                          <span>{subjectLabels.join(" · ")}</span>
                        )}
                        {subjectLabels.length > 0 && diff && (
                          <span className="ed-ev-sep" aria-hidden="true">
                            /
                          </span>
                        )}
                        {diff && (
                          <span
                            className="ed-ev-diff-inline"
                            title={compMeta?.difficultyReason}
                          >
                            <span>难度 {diff.label}</span>
                            <DifficultyBars min={diff.min} max={diff.max} />
                          </span>
                        )}
                      </div>
                    )}

                    <h2 className="ed-ev-row-title">{item.title}</h2>
                    {summary && <p className="ed-ev-row-excerpt">{summary}</p>}

                    <div className="ed-ev-row-foot">
                      <span className="ed-ev-row-foot-item">
                        <CalendarDays size={13.5} aria-hidden="true" />
                        <span>
                          {item.kind === "competition"
                            ? competitionDateLabel(item)
                            : item.event_at
                              ? new Date(item.event_at).toLocaleString("zh-CN", {
                                  timeZone: "Asia/Shanghai",
                                })
                              : item.created_at
                                ? new Date(item.created_at).toLocaleDateString("zh-CN")
                                : "时间待通知"}
                        </span>
                      </span>

                      {item.location && item.kind !== "competition" && (
                        <span className="ed-ev-row-foot-item">
                          <MapPin size={13.5} aria-hidden="true" />
                          <span>{item.location}</span>
                        </span>
                      )}

                      {typeof item.participants === "number" &&
                        item.participants > 0 &&
                        ["activity", "training"].includes(item.kind || "") && (
                          <span className="ed-ev-row-foot-item">
                            <Users size={13.5} aria-hidden="true" />
                            <span>{item.participants} 人已报名</span>
                          </span>
                        )}

                      {isJoined && (
                        <span className="ed-ev-row-foot-item ed-ev-enrolled-flag">
                          <CheckCircle2 size={13.5} aria-hidden="true" />
                          <span>已报名</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="ed-ev-row-aside">
                    {item.photo && (
                      <div className="ed-ev-row-thumb">
                        <img
                          src={item.photo}
                          alt={`${item.title || "活动"}配图`}
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                    <span className="ed-ev-row-cta">
                      <span>查看详情</span>
                      <ArrowUpRight
                        size={15}
                        className="ed-ev-row-cta-arrow"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* 4. Architectural Empty State */}
        {!isCompetitionLocked && displayedNotices.length === 0 && (
          <div
            key={`empty-${feedTransitionKey}`}
            className="ed-ev-empty"
            role="region"
            aria-label="当前分类暂无内容"
            data-ev-reveal="scale"
            data-ev-delay-fixed="true"
          >
            <div
              className="ed-ev-empty-lead"
              data-ev-reveal="up"
              data-ev-delay-fixed="true"
              style={{ "--ev-reveal-delay": "80ms" } as CSSProperties}
            >
              <div>
                <p className="ed-ev-empty-kicker">
                  {eventSearch
                    ? "SEARCH RESULT · 0 MATCHES"
                    : isCompetitionMode
                      ? "COMPETITION DISPATCH · 0 MATCHES"
                      : `${activeSubTab.label} · 暂未发布新动态`}
                </p>
                <h3>
                  {eventSearch
                    ? `没有找到与「${eventSearch}」相关的内容`
                    : isCompetitionMode
                      ? "当前学科方向暂无匹配的赛事"
                      : "这一分类暂未发布新的公开内容"}
                </h3>
                <p>
                  {eventSearch || isCompetitionMode
                    ? "可以尝试切换其他关键词或学科方向，或重置当前筛选条件查看完整目录。"
                    : "社团工作坊排期、技术分享、往期复盘资料与公开通知会在主办方确认后第一时间在此更新。你可以先通过问卷中心提议你想参加的主题。"}
                </p>
              </div>

              <div className="ed-ev-empty-actions">
                {eventSearch || (isCompetitionMode && competitionCategory !== "all") ? (
                  <button
                    type="button"
                    className="ed-ev-btn-primary"
                    onClick={resetFilters}
                  >
                    <span>重置筛选条件</span>
                  </button>
                ) : (
                  <Link
                    href="/surveys"
                    prefetch
                    className="ed-ev-btn-primary"
                    onMouseEnter={prefetchSurveysWorkspace}
                    onFocus={prefetchSurveysWorkspace}
                  >
                    <span>前往问卷中心提议主题</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>

            <div className="ed-ev-empty-guide">
              <p className="ed-ev-empty-guide-label">社团常设实践与探索入口</p>
              <ul className="ed-ev-guide-list">
                <li
                  data-ev-reveal="up"
                  data-ev-delay-fixed="true"
                  style={{ "--ev-reveal-delay": "90ms" } as CSSProperties}
                >
                  <button
                    type="button"
                    className="ed-ev-guide-link"
                    onClick={() => onNavigate("projects")}
                  >
                    <span className="ed-ev-guide-num">01</span>
                    <span className="ed-ev-guide-copy">
                      <strong>项目探索与自主立项</strong>
                      <span>嵌入式硬件、AI 应用与学生自主课题，随时发起或加入</span>
                    </span>
                    <ArrowUpRight size={16} className="ed-ev-guide-arrow" aria-hidden="true" />
                  </button>
                </li>
                <li
                  data-ev-reveal="up"
                  data-ev-delay-fixed="true"
                  style={{ "--ev-reveal-delay": "165ms" } as CSSProperties}
                >
                  <button
                    type="button"
                    className="ed-ev-guide-link"
                    onClick={() => onNavigate("mcm")}
                  >
                    <span className="ed-ev-guide-num">02</span>
                    <span className="ed-ev-guide-copy">
                      <strong>2027 美赛专区与思维互补组队</strong>
                      <span>查看模型串讲安排，完成十题测评匹配合拍的建模与编程搭档</span>
                    </span>
                    <ArrowUpRight size={16} className="ed-ev-guide-arrow" aria-hidden="true" />
                  </button>
                </li>
                <li
                  data-ev-reveal="up"
                  data-ev-delay-fixed="true"
                  style={{ "--ev-reveal-delay": "240ms" } as CSSProperties}
                >
                  <button
                    type="button"
                    className="ed-ev-guide-link"
                    onClick={() => onNavigate("recruitment")}
                  >
                    <span className="ed-ev-guide-num">03</span>
                    <span className="ed-ev-guide-copy">
                      <strong>招新咨询与活动问答</strong>
                      <span>不确定从哪里开始？向招新助手询问近期工作坊与入会方式</span>
                    </span>
                    <ArrowUpRight size={16} className="ed-ev-guide-arrow" aria-hidden="true" />
                  </button>
                </li>
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
