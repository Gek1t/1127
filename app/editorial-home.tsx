"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, QrCode } from "lucide-react";
import EditorialOrbitalGlobe from "./editorial-globe";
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
import { formatShortEditorialDate } from "./orbital-math";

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
}) {
  const [quickPrompt, setQuickPrompt] = useState("");
  const [scrollProgress, setScrollProgress] = useState(0);
  const manifestoRef = useRef<HTMLElement | null>(null);
  const joinStageRef = useRef<HTMLElement | null>(null);
  const darkTheaterRef = useRef(false);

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

  const scrollToManifesto = () => {
    manifestoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const memberDestination = resolveMemberDestination(me);

  return (
    <main className="ed-home">
      <div
        className="ed-scroll-progress"
        aria-hidden="true"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />

      {/* ACT 0: Complete Self-Contained Full-Viewport Opening Stage */}
      <div className="ed-opening-stage">
        <section className="ed-hero" aria-labelledby="ed-hero-heading">
          <div className="ed-hero-copy">
            <p className="ed-eyebrow">西交利物浦大学 · 物联网社</p>
            <h1 id="ed-hero-heading">
              连接想法，
              <br />
              一起造出真实作品。
            </h1>
            <p className="ed-hero-lead">
              面向全校的嵌入式硬件、AI 应用与竞赛实践社区。不限专业，欢迎从零开始，在这里把方案做成能运行的原型。
            </p>
            <div className="ed-hero-actions">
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
            <EditorialOrbitalGlobe onNavigate={(target) => onNavigate(target)} />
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

          <div className="ed-scroll-cue-bar">
            <button
              type="button"
              className="ed-scroll-cue-btn"
              onClick={scrollToManifesto}
            >
              <span>向下探索社团主张与实践</span>
              <ArrowDown size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* ACT 1: Full-Bleed Warm Stone Manifesto × Live 3-Column Hairline Schedule Strip */}
      <section
        ref={manifestoRef}
        className="ed-manifesto-band"
        aria-labelledby="ed-manifesto-heading"
      >
        <div className="ed-manifesto-inner">
          <div className="ed-manifesto-top">
            <div className="ed-manifesto-statement">
              <p className="ed-eyebrow">社团主张 · MANIFESTO</p>
              <h2 id="ed-manifesto-heading">
                不是听讲座的社团，
                <br />
                而是把想法做成真实原型。
              </h2>
            </div>

            <ul className="ed-manifesto-coords" aria-label="社团定位坐标">
              {EDITORIAL_COORDINATES.map((coord, idx) => (
                <li key={coord}>
                  <span className="ed-dim-num">0{idx + 1}</span>
                  <span>{coord}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="ed-pulse-strip" aria-label="近期日程与实时动态">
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
                {visibleNotices.slice(0, 3).map((n) => {
                  const dt = formatShortEditorialDate(n.event_at || n.created_at);
                  return (
                    <li key={n.id}>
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
                {FALLBACK_SCHEDULE.map((item) => (
                  <li key={item.title}>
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

          <div className="ed-join-copy">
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

          <figure className="ed-join-qr">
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
