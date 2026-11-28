"use client";

import {
  CSSProperties,
  FormEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ArrowRight, ArrowUpRight, QrCode } from "lucide-react";
import EditorialOrbitalGlobe from "./editorial-globe";
import type { GlobePortalLaunch } from "./globe-dive-portal";
import EditorialTerritories, {
  EditorialProjectTrack,
} from "./editorial-territories";
import EditorialMcmStage from "./editorial-mcm-stage";
import EditorialFaq from "./editorial-faq";
import {
  EDITORIAL_COORDINATES,
  FALLBACK_SCHEDULE,
  MemberAuthSnapshot,
  resolveMemberDestination,
  shouldActivateClosingTheater,
} from "./editorial-acts";
import {
  HOME_INTRO_TIMING,
  computeGlobeDockOffset,
  selectHomeIntroMode,
} from "./editorial-intro-motion";
import { formatShortEditorialDate } from "./orbital-math";
import { bindBidirectionalReveal } from "../lib/scroll-choreography";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Play full centered-globe ignition on initial homepage arrival; SPA tab returns
// use a brisk editorial settle so switching tabs never feels repetitive.
let hasPlayedFullHomeIntro = false;

export type EditorialNotice = {
  id?: string | number;
  title: string;
  kind?: string;
  content?: string;
  event_at?: string | null;
  created_at?: string | null;
  location?: string | null;
  [key: string]: unknown;
};

export default function EditorialHome({
  visibleNotices,
  projects,
  me,
  eventLabel,
  onNavigate,
  onOpenNotice,
  onOpenProject,
  onSetFilter,
  onAskBot,
  portalActiveTarget,
  onStartPortalDive,
}: {
  visibleNotices: EditorialNotice[];
  projects: EditorialProjectTrack[];
  me: MemberAuthSnapshot;
  eventLabel: (n: EditorialNotice) => string | undefined;
  onNavigate: (view: string) => void;
  onOpenNotice: (notice: EditorialNotice) => void;
  onOpenProject: (project: EditorialProjectTrack) => void;
  onSetFilter: (filter: string) => void;
  onAskBot: (question: string) => void;
  portalActiveTarget?: string | null;
  onStartPortalDive?: (launch: GlobePortalLaunch) => void;
}) {
  const [quickPrompt, setQuickPrompt] = useState("");
  const [scrollProgress, setScrollProgress] = useState(0);
  const mainRef = useRef<HTMLElement | null>(null);
  const openingStageRef = useRef<HTMLDivElement | null>(null);
  const globeStageRef = useRef<HTMLDivElement | null>(null);
  const introStartRef = useRef<number | null>(null);
  const joinStageRef = useRef<HTMLElement | null>(null);
  const darkTheaterRef = useRef(false);

  // Signature Opening Choreography: Centered Globe Ignition -> Spatial Dock -> Staggered Editorial Emergence
  useIsomorphicLayoutEffect(() => {
    const stageEl = openingStageRef.current;
    const globeEl = globeStageRef.current;
    const rootEl = document.documentElement;
    if (!stageEl || !globeEl) {
      delete rootEl.dataset.edIntroBoot;
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const mode = selectHomeIntroMode({
      reducedMotion,
      initialScrollY: window.scrollY,
      hasPlayedFullIntro: hasPlayedFullHomeIntro,
    });

    if (mode === "skip") {
      delete rootEl.dataset.edIntroBoot;
      delete rootEl.dataset.edHomeIntro;
      stageEl.dataset.introPhase = "settled";
      introStartRef.current = null;
      return;
    }

    let dockTimer = 0;
    let settleTimer = 0;

    const finishIntro = () => {
      if (dockTimer) window.clearTimeout(dockTimer);
      if (settleTimer) window.clearTimeout(settleTimer);
      hasPlayedFullHomeIntro = true;
      delete rootEl.dataset.edIntroBoot;
      delete rootEl.dataset.edHomeIntro;
      stageEl.dataset.introPhase = "settled";
      stageEl.style.removeProperty("--globe-intro-dx");
      stageEl.style.removeProperty("--globe-intro-dy");
      stageEl.style.removeProperty("--globe-intro-scale");
    };

    if (mode === "quick") {
      delete rootEl.dataset.edIntroBoot;
      delete rootEl.dataset.edHomeIntro;
      stageEl.dataset.introPhase = "quick-enter";
      settleTimer = window.setTimeout(
        finishIntro,
        HOME_INTRO_TIMING.quickReturnDurationMs,
      );
      return () => {
        if (settleTimer) window.clearTimeout(settleTimer);
        delete rootEl.dataset.edHomeIntro;
      };
    }

    // Ensure untransformed resting geometry before measuring (StrictMode safe)
    stageEl.dataset.introPhase = "idle";
    stageEl.style.removeProperty("--globe-intro-dx");
    stageEl.style.removeProperty("--globe-intro-dy");
    stageEl.style.removeProperty("--globe-intro-scale");

    // Measure resting Hero slot synchronously before first paint (FLIP start frame)
    const rect = globeEl.getBoundingClientRect();
    const offset = computeGlobeDockOffset(rect, {
      width: window.innerWidth,
      height: window.innerHeight,
      headerHeight: 0,
    });

    stageEl.style.setProperty("--globe-intro-dx", `${offset.dx}px`);
    stageEl.style.setProperty("--globe-intro-dy", `${offset.dy}px`);
    stageEl.style.setProperty("--globe-intro-scale", `${offset.scale}`);
    delete rootEl.dataset.edIntroBoot;
    rootEl.dataset.edHomeIntro = "igniting";
    stageEl.dataset.introPhase = "igniting";
    introStartRef.current = performance.now();

    const abortOnScroll = () => {
      if (window.scrollY > HOME_INTRO_TIMING.scrollAbortThresholdPx) {
        introStartRef.current = null;
        finishIntro();
        window.removeEventListener("scroll", abortOnScroll);
      }
    };
    window.addEventListener("scroll", abortOnScroll, { passive: true });

    dockTimer = window.setTimeout(() => {
      rootEl.dataset.edHomeIntro = "docking";
      stageEl.dataset.introPhase = "docking";
    }, HOME_INTRO_TIMING.igniteDurationMs);

    settleTimer = window.setTimeout(() => {
      window.removeEventListener("scroll", abortOnScroll);
      finishIntro();
    }, HOME_INTRO_TIMING.totalDurationMs);

    return () => {
      window.removeEventListener("scroll", abortOnScroll);
      if (dockTimer) window.clearTimeout(dockTimer);
      if (settleTimer) window.clearTimeout(settleTimer);
      delete rootEl.dataset.edIntroBoot;
      delete rootEl.dataset.edHomeIntro;
      stageEl.style.removeProperty("--globe-intro-dx");
      stageEl.style.removeProperty("--globe-intro-dy");
      stageEl.style.removeProperty("--globe-intro-scale");
    };
  }, []);

  // Bidirectional Scroll-Triggered Editorial Reveal (ACT 1 - ACT 5, smooth entry both scrolling down & up)
  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;

    return bindBidirectionalReveal({
      root,
      motionClass: "ed-scroll-motion",
      revealSelector: "[data-ed-reveal]",
      revealedAttr: "data-ed-revealed",
      enterRatio: 0.96,
      topEnterRatio: 0.04,
      resetBufferPx: 24,
    });
  }, [visibleNotices.length, projects.length]);

  useEffect(() => {
    let rafId = 0;

    const evaluateScroll = () => {
      rafId = 0;
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      const scrollRemaining = Math.max(0, scrollable - window.scrollY);
      const progress =
        scrollable <= 0
          ? 0
          : Math.max(0, Math.min(1, window.scrollY / scrollable));
      setScrollProgress(progress);

      const closingStage = joinStageRef.current;
      if (closingStage) {
        const rect = closingStage.getBoundingClientRect();
        const nextDark = shouldActivateClosingTheater(
          rect.top,
          window.innerHeight,
          scrollRemaining,
          darkTheaterRef.current,
        );
        if (nextDark !== darkTheaterRef.current) {
          darkTheaterRef.current = nextDark;
          if (nextDark) {
            document.documentElement.dataset.edTheater = "dark";
          } else {
            delete document.documentElement.dataset.edTheater;
          }
        }
      }
    };

    const scheduleEval = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(evaluateScroll);
      }
    };

    evaluateScroll();
    window.addEventListener("scroll", scheduleEval, { passive: true });
    window.addEventListener("resize", scheduleEval, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleEval);
      window.removeEventListener("resize", scheduleEval);
      delete document.documentElement.dataset.edTheater;
      darkTheaterRef.current = false;
    };
  }, []);

  const handleQuickAsk = (event: FormEvent) => {
    event.preventDefault();
    onAskBot(quickPrompt.trim());
  };

  const memberDestination = resolveMemberDestination(me);

  return (
    <main ref={mainRef} className="ed-home">
      <div
        className="ed-scroll-progress"
        aria-hidden="true"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />

      {/* ACT 0: Complete Self-Contained Full-Viewport Opening Stage */}
      <div
        ref={openingStageRef}
        className="ed-opening-stage"
        data-globe-focusing={portalActiveTarget ?? undefined}
      >
        <section className="ed-hero" aria-labelledby="ed-hero-heading">
          <div className="ed-hero-copy">
            <p className="ed-eyebrow ed-hero-stagger ed-hero-stagger-1">
              西交利物浦大学 · 物联网社
            </p>
            <h1 id="ed-hero-heading">
              <span className="ed-line-mask">
                <span className="ed-line-inner ed-line-inner-1">连接想法，</span>
              </span>
              <span className="ed-line-mask">
                <span className="ed-line-inner ed-line-inner-2">
                  一起造出真实作品。
                </span>
              </span>
            </h1>
            <p className="ed-hero-lead ed-hero-stagger ed-hero-stagger-3">
              面向全校的嵌入式硬件、AI 应用与竞赛实践社区。不限专业，欢迎从零开始，在这里把方案做成能运行的原型。
            </p>
            <div className="ed-hero-actions ed-hero-stagger ed-hero-stagger-4">
              <button
                type="button"
                className="ed-btn-primary"
                onClick={() => onNavigate("projects")}
              >
                探索学生项目
              </button>
              <button
                type="button"
                className="ed-link-arrow"
                onClick={() => onNavigate("recruitment")}
              >
                了解入会方式 <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="ed-hero-visual">
            <EditorialOrbitalGlobe
              stageRef={globeStageRef}
              introStartRef={introStartRef}
              portalActive={Boolean(portalActiveTarget)}
              onStartPortalDive={onStartPortalDive}
              onNavigate={(target) => onNavigate(target)}
            />
          </div>
        </section>

        <div className="ed-opening-foot">
          {/* Signature Full-Width Inline Command Bar -> Live Wired to Recruitment Bot */}
          <section className="ed-command-band" aria-label="快捷招新咨询">
            <form className="ed-command-form" onSubmit={handleQuickAsk}>
              <span className="ed-command-slash" aria-hidden="true">/</span>
              <label htmlFor="ed-home-ask-input" className="ed-sr-only">
                向物联网社招新助手提问
              </label>
              <input
                id="ed-home-ask-input"
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="问问招新助手：零基础能加入吗？非物联网专业可以报名吗？最近有哪些竞赛？"
                maxLength={200}
              />
              <button
                type="submit"
                className="ed-command-submit"
                aria-label="前往招新助手提问"
              >
                <span>去问助手</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* ACT 1: Full-Bleed Warm Stone Manifesto × Live 3-Column Hairline Schedule Strip */}
      <section
        className="ed-manifesto-band"
        aria-labelledby="ed-manifesto-heading"
      >
        <div className="ed-manifesto-inner">
          <div className="ed-manifesto-top">
            <div className="ed-manifesto-statement" data-ed-reveal="up">
              <p className="ed-eyebrow">社团主张 · MANIFESTO</p>
              <h2 id="ed-manifesto-heading">
                不是听讲座的社团，
                <br />
                而是把想法做成真实原型。
              </h2>
            </div>

            <ul className="ed-manifesto-coords" aria-label="社团定位坐标">
              {EDITORIAL_COORDINATES.map((coord, idx) => (
                <li
                  key={coord}
                  data-ed-reveal="up"
                  style={
                    { "--ed-reveal-delay": `${90 + idx * 80}ms` } as CSSProperties
                  }
                >
                  <span className="ed-dim-num">0{idx + 1}</span>
                  <span>{coord}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="ed-pulse-strip"
            aria-label="近期日程与实时动态"
            data-ed-reveal="up"
            style={{ "--ed-reveal-delay": "120ms" } as CSSProperties}
          >
            <div className="ed-pulse-label">
              <span>近期动态</span>
              <button
                type="button"
                className="ed-micro-link"
                onClick={() => onNavigate("events")}
              >
                全部通知 <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>

            {visibleNotices.length > 0 ? (
              <ul className="ed-pulse-list">
                {visibleNotices.slice(0, 3).map((n, idx) => {
                  const dt = formatShortEditorialDate(n.event_at || n.created_at);
                  return (
                    <li
                      key={n.id}
                      data-ed-reveal="up"
                      style={
                        {
                          "--ed-reveal-delay": `${140 + idx * 85}ms`,
                        } as CSSProperties
                      }
                    >
                      <button
                        type="button"
                        className="ed-pulse-item"
                        onClick={() => onOpenNotice(n)}
                      >
                        <span className="ed-pulse-date">{dt.code}</span>
                        <span className="ed-pulse-copy">
                          <strong>{n.title}</strong>
                          <small>
                            {eventLabel(n) || "社团通知"}
                            {n.location ? ` · ${n.location}` : ""}
                          </small>
                        </span>
                        <ArrowUpRight
                          size={15}
                          className="ed-pulse-arrow"
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="ed-pulse-list">
                {FALLBACK_SCHEDULE.map((item, idx) => (
                  <li
                    key={item.title}
                    data-ed-reveal="up"
                    style={
                      {
                        "--ed-reveal-delay": `${140 + idx * 85}ms`,
                      } as CSSProperties
                    }
                  >
                    {item.target === "surveys" ? (
                      <a href="/surveys" className="ed-pulse-item">
                        <span className="ed-pulse-date">{item.date}</span>
                        <span className="ed-pulse-copy">
                          <strong>{item.title}</strong>
                          <small>{item.kind}</small>
                        </span>
                        <ArrowUpRight
                          size={15}
                          className="ed-pulse-arrow"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="ed-pulse-item"
                        onClick={() => onNavigate(item.target)}
                      >
                        <span className="ed-pulse-date">{item.date}</span>
                        <span className="ed-pulse-copy">
                          <strong>{item.title}</strong>
                          <small>{item.kind}</small>
                        </span>
                        <ArrowUpRight
                          size={15}
                          className="ed-pulse-arrow"
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* ACT 2: Sticky Split Showcase — 3 Non-Overlapping Club Territories */}
      <EditorialTerritories
        projects={projects}
        onNavigate={onNavigate}
        onOpenProject={onOpenProject}
        onSetFilter={onSetFilter}
      />

      {/* ACT 3: Warm Stone Optical Spectrum — MCM 2027 Complementary Teaming */}
      <EditorialMcmStage
        memberDestination={memberDestination}
        hasProfile={Boolean(me.profile)}
        onNavigate={onNavigate}
      />

      {/* ACT 4: Minimalist FAQ — Daylight Q&A Closure */}
      <EditorialFaq onAskBot={onAskBot} onNavigate={onNavigate} />

      {/* ACT 5: Earned Obsidian Finale — Closing Invitation Spotlight + Dark Footer */}
      <section
        ref={joinStageRef}
        className="ed-band ed-join-band"
        aria-labelledby="ed-join-heading"
      >
        <div
          className="ed-join-shell"
          data-ed-reveal="scale"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
            const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
            e.currentTarget.style.setProperty("--spot-x", `${x.toFixed(1)}%`);
            e.currentTarget.style.setProperty("--spot-y", `${y.toFixed(1)}%`);
          }}
        >
          <div className="ed-join-spotlight" aria-hidden="true" />
          <div className="ed-join-prism-wash" aria-hidden="true" />

          <div
            className="ed-join-copy"
            data-ed-reveal="up"
            style={{ "--ed-reveal-delay": "90ms" } as CSSProperties}
          >
            <p className="ed-eyebrow">加入物联网社</p>
            <h2 id="ed-join-heading">
              想参加项目或竞赛？
              <br />
              先来聊聊你在意的方向。
            </h2>
            <p className="ed-join-desc">
              不限专业，也不要求已有项目经验。可以直接问招新助手了解活动、会费与流程，或扫码联系社团负责人。
            </p>
            <p className="ed-meta-line">
              面向全校开放 · 随时可加入 · 招新助手 24 小时答疑
            </p>
            <div className="ed-hero-actions ed-join-actions">
              <button
                type="button"
                className="ed-btn-primary ed-join-cta-primary"
                onClick={() => onNavigate("recruitment")}
              >
                <span className="ed-join-cta-glint" aria-hidden="true" />
                <span className="ed-join-cta-label">咨询入会与联系方式</span>
                <ArrowRight
                  size={16}
                  className="ed-join-cta-arrow"
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                className="ed-link-arrow"
                onClick={() => onNavigate(memberDestination)}
              >
                {me.profile ? "进入我的工作台" : "成员登录"}{" "}
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          <figure
            className="ed-join-qr"
            data-ed-reveal="up"
            style={{ "--ed-reveal-delay": "190ms" } as CSSProperties}
          >
            <div className="ed-join-qr-frame">
              <img
                src="/recruitment/bot-qr.png"
                alt="扫码进入物联网社招新咨询"
                width={184}
                height={184}
                referrerPolicy="no-referrer"
              />
            </div>
            <figcaption>
              <strong>
                <QrCode size={14} aria-hidden="true" /> 扫码了解物联网社
              </strong>
              <span>招新咨询 · 入会指引</span>
            </figcaption>
          </figure>
        </div>
      </section>
    </main>
  );
}
