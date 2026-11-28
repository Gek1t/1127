"use client";

import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Download, Maximize2, Minus, Plus, X } from "lucide-react";
import {
  buildMonthCalendarCells,
  getSessionByIso,
  getStageById,
  MCM_FAQS,
  MCM_MODELIC_PLANS,
  MCM_STAGES,
  MCM_TIERS,
  WEEKDAY_HEADERS,
  type McmSessionDate,
  type McmStageId,
} from "../lib/mcm-schedule";
import {
  bindBidirectionalReveal,
  computeOpeningParallax,
  computeScrollProgress,
} from "../lib/scroll-choreography";
import "./mcm-hub.css";

export default function McmHub({
  authenticated,
  onLogin,
  onMatch,
}: {
  authenticated: boolean;
  onLogin: () => void;
  onMatch: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const hubRef = useRef<HTMLElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const passCardRef = useRef<HTMLElement>(null);
  const consultHighlightTimer = useRef<number | null>(null);

  const [activeStageId, setActiveStageId] = useState<McmStageId>("dec-models");
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>("faq-team");
  const [consultContext, setConsultContext] = useState<string | null>(null);
  const [consultHighlighted, setConsultHighlighted] = useState(false);

  const decCells = useMemo(() => buildMonthCalendarCells(2026, 12), []);
  const janCells = useMemo(() => buildMonthCalendarCells(2027, 1), []);
  const activeStage = getStageById(activeStageId);
  const selectedSession = getSessionByIso(selectedDateIso);

  // Continuous 60fps scroll-linked reading progress hairline + opening-stage parallax
  useEffect(() => {
    if (!authenticated || typeof window === "undefined") return;
    const hub = hubRef.current;
    if (!hub) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId: number | null = null;

    const syncScroll = () => {
      rafId = null;
      const scrollY = window.scrollY;
      const progress = computeScrollProgress(
        scrollY,
        document.documentElement.scrollHeight,
        window.innerHeight,
      );
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }

      const parallax = computeOpeningParallax(scrollY, 460, reducedMotion);
      hub.style.setProperty("--mcm-stage-opacity", String(parallax.stageOpacity));
      hub.style.setProperty("--mcm-stage-scale", String(parallax.stageScale));
      hub.style.setProperty("--mcm-copy-y", `${parallax.copyShiftY}px`);
      hub.style.setProperty("--mcm-pass-y", `${parallax.visualShiftY}px`);
      hub.style.setProperty(
        "--mcm-rail-y",
        `${Number((parallax.copyShiftY * 0.55).toFixed(2))}px`,
      );
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncScroll);
    };

    syncScroll();
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("resize", scheduleSync, { passive: true });
    return () => {
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [authenticated]);

  // Bidirectional homepage-caliber scroll choreography (glides up on scroll down, glides down on scroll up)
  useEffect(() => {
    if (!authenticated) return;
    const hub = hubRef.current;
    if (!hub) return;

    return bindBidirectionalReveal({
      root: hub,
      motionClass: "mcm-scroll-motion",
      revealSelector: "[data-mcm-reveal]",
      revealedAttr: "data-mcm-revealed",
      enterRatio: 0.94,
      topEnterRatio: 0.04,
      resetBufferPx: 24,
    });
  }, [authenticated]);

  useEffect(() => {
    return () => {
      if (consultHighlightTimer.current !== null) {
        window.clearTimeout(consultHighlightTimer.current);
      }
    };
  }, []);

  if (!authenticated) {
    return (
      <section className="ic-section mcm-hub mcm-locked">
        <span className="mcm-locked-rule" aria-hidden="true" />
        <span className="mcm-eyebrow mcm-locked-item mcm-locked-d1">MCM / ICM</span>
        <h1 className="mcm-locked-item mcm-locked-d2">美赛专区</h1>
        <p className="mcm-locked-item mcm-locked-d3">
          登录后查看培训安排、服务价格与咨询方式，也可以进入美赛组队。
        </p>
        <div className="mcm-locked-cta mcm-locked-item mcm-locked-d4">
          <button type="button" className="ic-button" onClick={onLogin}>
            登录查看美赛专区
          </button>
        </div>
      </section>
    );
  }

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleConsultIntent = (label: string) => {
    setConsultContext(label);
    setConsultHighlighted(true);
    scrollToSection("mcm-consultation");
    if (consultHighlightTimer.current !== null) {
      window.clearTimeout(consultHighlightTimer.current);
    }
    consultHighlightTimer.current = window.setTimeout(() => {
      setConsultHighlighted(false);
    }, 1800);
  };

  const handleSelectStage = (stageId: McmStageId) => {
    setActiveStageId(stageId);
    if (selectedSession && selectedSession.stageId !== stageId) {
      setSelectedDateIso(null);
    }
  };

  const handleSelectSession = (session: McmSessionDate) => {
    setActiveStageId(session.stageId);
    setSelectedDateIso((prev) => (prev === session.iso ? null : session.iso));
  };

  const toggleFaq = (id: string) => {
    setOpenFaqId((prev) => (prev === id ? null : id));
  };

  const handlePassPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = passCardRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const rx = ((py - 50) / 50) * -2.2;
    const ry = ((px - 50) / 50) * 2.6;
    el.style.setProperty("--mx", `${px.toFixed(1)}%`);
    el.style.setProperty("--my", `${py.toFixed(1)}%`);
    el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
  };

  const handlePassPointerLeave = () => {
    const el = passCardRef.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--mx", "84%");
    el.style.setProperty("--my", "18%");
  };

  let decTileIdx = 0;
  let janTileIdx = 0;

  return (
    <section className="mcm-hub mcm-v3" ref={hubRef} aria-label="美赛专区">
      {/* Razor-thin Scroll Reading Progress Hairline under Sticky Header */}
      <div
        ref={progressBarRef}
        className="ed-scroll-progress"
        aria-hidden="true"
        style={{ transform: "scaleX(0)" }}
      />

      {/* Opening Composition: Full-Viewport Balanced Hero + Bottom Section Index Rail */}
      <div className="mcm-v3-opening">
        <div className="mcm-v3-hero">
          <div className="mcm-v3-hero-copy">
            <span className="mcm-v3-eyebrow mcm-v3-enter mcm-v3-d1">MCM / ICM · 2027 备赛</span>
            <h1 className="mcm-v3-enter mcm-v3-d2">
              准备美赛，
              <br />
              先把计划排好。
            </h1>
            <p className="mcm-v3-lead mcm-v3-enter mcm-v3-d3">
              找队友、看培训日程，或了解 Modelic 使用方案。
            </p>
            <div className="mcm-v3-actions mcm-v3-enter mcm-v3-d4">
              <button type="button" className="mcm-v3-btn-primary" onClick={onMatch}>
                <span>进入美赛组队</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="mcm-v3-btn-secondary"
                onClick={() => scrollToSection("mcm-pricing")}
              >
                了解培训与价格
              </button>
            </div>
            <p className="mcm-v3-disclaimer mcm-v3-enter mcm-v3-d5">
              培训为自愿选择的付费合作服务，组队无需购买课程。
            </p>
          </div>

          <div className="mcm-v3-pass-wrap">
            <aside
              ref={passCardRef}
              className="mcm-v3-pass mcm-v3-enter-card"
              onPointerMove={handlePassPointerMove}
              onPointerLeave={handlePassPointerLeave}
              aria-label="备赛直播培训概览"
            >
              <div className="mcm-v3-pass-grid" aria-hidden="true" />
              <div className="mcm-v3-pass-glow" aria-hidden="true" />
              <span className="mcm-v3-corner is-tl" aria-hidden="true" />
              <span className="mcm-v3-corner is-tr" aria-hidden="true" />
              <span className="mcm-v3-corner is-bl" aria-hidden="true" />
              <span className="mcm-v3-corner is-br" aria-hidden="true" />
              <div className="mcm-v3-pass-top">
                <span>LIVE TRAINING PASS</span>
                <span>2026.12 — 2027.01</span>
              </div>
              <h2 className="mcm-v3-pass-title">
                模型串讲
                <span>＋ Modelic 实训</span>
              </h2>
              <div className="mcm-v3-pass-metrics">
                <div>
                  <div className="mcm-v3-pass-num">
                    <strong>08</strong>
                    <span>场</span>
                  </div>
                  <small>分两阶段 · 周末开展</small>
                </div>
                <div>
                  <div className="mcm-v3-pass-num">
                    <strong>20</strong>
                    <span>小时</span>
                  </div>
                  <small>每场 2.5 小时深度实训</small>
                </div>
              </div>
              <div className="mcm-v3-pass-foot">
                <span className="mcm-v3-pass-item">
                  <i className="mcm-v3-diamond" aria-hidden="true" />
                  腾讯会议 · 线上直播
                </span>
                <span className="mcm-v3-pass-item">
                  <i className="mcm-v3-diamond" aria-hidden="true" />
                  含 3 个月 Modelic 使用
                </span>
              </div>
            </aside>
          </div>
        </div>

        <nav className="mcm-v3-hero-rail mcm-v3-enter mcm-v3-d5" aria-label="本页章节导航">
          <div className="mcm-v3-rail-links">
            <button
              type="button"
              className="mcm-v3-rail-btn"
              onClick={() => scrollToSection("mcm-schedule")}
            >
              <span>01</span>
              <strong>培训日程</strong>
            </button>
            <button
              type="button"
              className="mcm-v3-rail-btn"
              onClick={() => scrollToSection("mcm-pricing")}
            >
              <span>02</span>
              <strong>报名与软件</strong>
            </button>
            <button
              type="button"
              className="mcm-v3-rail-btn"
              onClick={() => scrollToSection("mcm-consultation")}
            >
              <span>03</span>
              <strong>咨询与答疑</strong>
            </button>
          </div>
          <span className="mcm-v3-rail-meta">2026.12 — 2027.01 · 8 场线上直播</span>
        </nav>
      </div>

      {/* Section 01: Unified Architectural Dual-Month Calendar + Stage Inspector */}
      <section
        className="mcm-v3-section"
        id="mcm-schedule"
        aria-labelledby="mcm-schedule-title"
      >
        <span className="mcm-v3-sec-rule" aria-hidden="true" data-mcm-reveal="scale-x" />
        <div className="mcm-v3-sec-head">
          <div data-mcm-reveal="up">
            <span className="mcm-v3-sec-kicker">01. SCHEDULE</span>
            <h2 id="mcm-schedule-title">哪些天上课？</h2>
          </div>
          <p
            className="mcm-v3-sec-note"
            data-mcm-reveal="up"
            style={{ "--mcm-reveal-delay": "90ms" } as CSSProperties}
          >
            共 8 场 · 每场 2.5 小时
          </p>
        </div>

        <div
          className="mcm-v3-shell mcm-v3-cal-grid"
          data-mcm-reveal="scale"
          style={{ "--mcm-reveal-delay": "70ms" } as CSSProperties}
        >
          {/* Dec 2026 */}
          <div
            className={`mcm-v3-cal-pane ${activeStageId === "dec-models" ? "is-focused-cobalt" : ""}`}
            data-mcm-reveal="up"
            style={{ "--mcm-reveal-delay": "120ms" } as CSSProperties}
          >
            <div className="mcm-v3-cal-top">
              <strong>2026 年 12 月</strong>
              <span className="is-cobalt">模型串讲 · 4 场</span>
            </div>
            <div className="mcm-v3-weekdays" aria-hidden="true">
              {WEEKDAY_HEADERS.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="mcm-v3-days" role="group" aria-label="2026年12月课程日历">
              {decCells.map((cell) => {
                if (cell.day === null) {
                  return <span key={cell.key} className="mcm-v3-day is-empty" aria-hidden="true" />;
                }
                if (cell.session) {
                  const isSelected = selectedDateIso === cell.session.iso;
                  const tileIdx = decTileIdx++;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className={`mcm-v3-day is-session is-cobalt ${isSelected ? "is-selected" : ""}`}
                      style={{ "--tile-idx": tileIdx } as CSSProperties}
                      aria-pressed={isSelected}
                      aria-label={`${cell.session.label} ${cell.session.weekdayLabel} 模型串讲`}
                      onClick={() => handleSelectSession(cell.session!)}
                    >
                      {cell.day}
                    </button>
                  );
                }
                return (
                  <span key={cell.key} className="mcm-v3-day">
                    {cell.day}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Jan 2027 */}
          <div
            className={`mcm-v3-cal-pane ${activeStageId === "jan-modelic" ? "is-focused-obsidian" : ""}`}
            data-mcm-reveal="up"
            style={{ "--mcm-reveal-delay": "200ms" } as CSSProperties}
          >
            <div className="mcm-v3-cal-top">
              <strong>2027 年 1 月</strong>
              <span className="is-obsidian">Modelic 实训 · 4 场</span>
            </div>
            <div className="mcm-v3-weekdays" aria-hidden="true">
              {WEEKDAY_HEADERS.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="mcm-v3-days" role="group" aria-label="2027年1月课程日历">
              {janCells.map((cell) => {
                if (cell.day === null) {
                  return <span key={cell.key} className="mcm-v3-day is-empty" aria-hidden="true" />;
                }
                if (cell.session) {
                  const isSelected = selectedDateIso === cell.session.iso;
                  const tileIdx = janTileIdx++;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className={`mcm-v3-day is-session is-obsidian ${isSelected ? "is-selected" : ""}`}
                      style={{ "--tile-idx": tileIdx } as CSSProperties}
                      aria-pressed={isSelected}
                      aria-label={`${cell.session.label} ${cell.session.weekdayLabel} Modelic 实训`}
                      onClick={() => handleSelectSession(cell.session!)}
                    >
                      {cell.day}
                    </button>
                  );
                }
                return (
                  <span key={cell.key} className="mcm-v3-day">
                    {cell.day}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Interactive Stage Inspector */}
          <div
            className="mcm-v3-inspector"
            data-mcm-reveal="up"
            style={{ "--mcm-reveal-delay": "280ms" } as CSSProperties}
          >
            <div>
              <div className="mcm-v3-seg" role="tablist" aria-label="切换培训阶段">
                {MCM_STAGES.map((stage) => {
                  const selected = stage.id === activeStageId;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className={`mcm-v3-seg-btn ${selected ? "is-active" : ""}`}
                      onClick={() => handleSelectStage(stage.id)}
                    >
                      {stage.tabLabel}
                    </button>
                  );
                })}
              </div>

              <div
                className="mcm-v3-inspector-body"
                key={`${activeStage.id}-${selectedSession?.iso ?? "stage"}`}
              >
                <h3>{activeStage.heading}</h3>
                {selectedSession && selectedSession.stageId === activeStage.id && (
                  <p className="mcm-v3-selected-line">
                    已选：{selectedSession.label}（{selectedSession.weekdayLabel}）· 2.5 小时
                  </p>
                )}
                <p>{activeStage.summary}</p>
              </div>
            </div>

            <div className="mcm-v3-inspector-meta">
              <div>
                <small>授课方式</small>
                <strong>{activeStage.formatLabel}</strong>
              </div>
              <div>
                <small>开课时段</small>
                <strong>{activeStage.timeNote}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: Unified Pricing Matrix + Integrated Modelic Subscription Strip */}
      <section
        className="mcm-v3-section"
        id="mcm-pricing"
        aria-labelledby="mcm-price-title"
      >
        <span className="mcm-v3-sec-rule" aria-hidden="true" data-mcm-reveal="scale-x" />
        <div className="mcm-v3-sec-head">
          <div data-mcm-reveal="up">
            <span className="mcm-v3-sec-kicker">02. TUITION &amp; SOFTWARE</span>
            <h2 id="mcm-price-title">一个人报名，还是和队友一起？</h2>
          </div>
          <p
            className="mcm-v3-sec-note"
            data-mcm-reveal="up"
            style={{ "--mcm-reveal-delay": "90ms" } as CSSProperties}
          >
            人民币 · 按人计费
          </p>
        </div>

        <div
          className="mcm-v3-shell"
          data-mcm-reveal="scale"
          style={{ "--mcm-reveal-delay": "70ms" } as CSSProperties}
        >
          <div className="mcm-v3-tiers">
            {MCM_TIERS.map((tier, idx) => (
              <article
                key={tier.id}
                className={`mcm-v3-tier ${tier.featured ? "is-featured" : ""}`}
                data-mcm-reveal="up"
                style={{ "--mcm-reveal-delay": `${110 + idx * 90}ms` } as CSSProperties}
              >
                <div>
                  <div className="mcm-v3-tier-top">
                    <span className="mcm-v3-tier-name">{tier.label}</span>
                    {tier.totalNote && (
                      <span className="mcm-v3-tier-total">{tier.totalNote}</span>
                    )}
                  </div>
                  <div className="mcm-v3-tier-price">
                    <strong>¥{tier.price}</strong>
                    <span>{tier.unit}</span>
                  </div>
                  <p className="mcm-v3-tier-desc">{tier.description}</p>
                </div>
                <button
                  type="button"
                  className={`mcm-v3-tier-btn ${tier.featured ? "is-featured" : ""}`}
                  onClick={() =>
                    handleConsultIntent(
                      tier.totalNote
                        ? `${tier.label}（¥${tier.price}/人 · ${tier.totalNote}）`
                        : `${tier.label}（¥${tier.price}/人）`
                    )
                  }
                >
                  <span>{tier.ctaLabel}</span>
                  {tier.featured && <ArrowRight size={15} aria-hidden="true" />}
                </button>
              </article>
            ))}
          </div>

          <div
            className="mcm-v3-modelic"
            data-mcm-reveal="up"
            style={{ "--mcm-reveal-delay": "260ms" } as CSSProperties}
          >
            <div className="mcm-v3-modelic-copy">
              <small>MODELIC 单独使用</small>
              <strong>只想单独使用 Modelic？</strong>
              <p>报课已含 3 个月使用，无需重复购买；暂不支持按月付费。</p>
            </div>
            <div className="mcm-v3-modelic-plans">
              {MCM_MODELIC_PLANS.map((plan) => (
                <div className="mcm-v3-modelic-plan" key={plan.id}>
                  <small>{plan.label}</small>
                  <strong>
                    {plan.price}
                    <span>{plan.unit}</span>
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p
          className="mcm-v3-footnote"
          data-mcm-reveal="up"
          style={{ "--mcm-reveal-delay": "320ms" } as CSSProperties}
        >
          培训费与比赛官方报名费分开，支付与退改规则请在付款前确认。
        </p>
      </section>

      {/* Section 03: Unified Consultation QR & Numbered FAQ Split */}
      <section
        className="mcm-v3-section"
        id="mcm-consultation"
        aria-labelledby="mcm-consult-title"
      >
        <span className="mcm-v3-sec-rule" aria-hidden="true" data-mcm-reveal="scale-x" />
        <div className="mcm-v3-sec-head">
          <div data-mcm-reveal="up">
            <span className="mcm-v3-sec-kicker">03. CONSULTATION &amp; FAQ</span>
            <h2 id="mcm-consult-title">咨询与常见疑问</h2>
          </div>
          <p
            className="mcm-v3-sec-note"
            data-mcm-reveal="up"
            style={{ "--mcm-reveal-delay": "90ms" } as CSSProperties}
          >
            微信扫码沟通 · 添加可备注“美赛咨询”
          </p>
        </div>

        <div
          className={`mcm-v3-shell mcm-v3-bottom-shell ${consultHighlighted ? "is-highlighted" : ""}`}
          data-mcm-reveal="scale"
          style={{ "--mcm-reveal-delay": "70ms" } as CSSProperties}
        >
          {/* Left Pane: WeChat Consultation */}
          <div
            className="mcm-v3-consult-pane"
            data-mcm-reveal="up"
            style={{ "--mcm-reveal-delay": "110ms" } as CSSProperties}
          >
            <div>
              <span className="mcm-v3-pane-tag">WECHAT CONSULTATION</span>
              <h3>想报课，或还有问题？微信里聊清楚。</h3>
              <p>咨询课程安排、整队报名条件与 Modelic 使用方案。</p>
              {consultContext && (
                <p className="mcm-v3-consult-intent">咨询意向：{consultContext}</p>
              )}
            </div>

            <div className="mcm-v3-consult-body">
              <button
                type="button"
                className="mcm-v3-qr-frame"
                data-mcm-reveal="scale"
                style={{ "--mcm-reveal-delay": "200ms" } as CSSProperties}
                onClick={() => dialog.current?.showModal()}
                aria-label="放大查看美赛咨询微信二维码"
              >
                <img
                  src="/mcm/consultation.jpg"
                  alt="美赛培训与 Modelic 详细咨询微信二维码"
                  width={681}
                  height={667}
                />
              </button>
              <div className="mcm-v3-consult-actions">
                <button
                  type="button"
                  className="mcm-v3-btn-primary"
                  onClick={() => dialog.current?.showModal()}
                >
                  <Maximize2 size={15} aria-hidden="true" />
                  <span>放大二维码</span>
                </button>
                <a
                  className="mcm-v3-btn-secondary"
                  href="/mcm/consultation.jpg"
                  download="美赛咨询二维码.jpg"
                >
                  <Download size={15} aria-hidden="true" />
                  <span>保存图片</span>
                </a>
              </div>
            </div>
          </div>

          {/* Right Pane: Numbered 01-04 FAQ Accordion */}
          <div className="mcm-v3-faq-pane">
            <span
              className="mcm-v3-pane-tag"
              data-mcm-reveal="up"
              style={{ "--mcm-reveal-delay": "110ms" } as CSSProperties}
            >
              FREQUENTLY ASKED
            </span>
            <div className="mcm-v3-faq-list">
              {MCM_FAQS.map((item, idx) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`mcm-v3-faq-item ${isOpen ? "is-open" : ""}`}
                    data-mcm-reveal="up"
                    style={{ "--mcm-reveal-delay": `${140 + idx * 80}ms` } as CSSProperties}
                  >
                    <button
                      type="button"
                      className="mcm-v3-faq-trigger"
                      aria-expanded={isOpen}
                      aria-controls={`panel-${item.id}`}
                      onClick={() => toggleFaq(item.id)}
                    >
                      <span className="mcm-v3-faq-left">
                        <span className="mcm-v3-faq-num">{item.num}</span>
                        <span className="mcm-v3-faq-q">{item.question}</span>
                      </span>
                      <span className="mcm-v3-faq-icon" aria-hidden="true">
                        <Plus size={16} className="mcm-v3-faq-icon-plus" />
                        <Minus size={16} className="mcm-v3-faq-icon-minus" />
                      </span>
                    </button>
                    <div
                      id={`panel-${item.id}`}
                      className="mcm-v3-faq-collapse"
                      aria-hidden={!isOpen}
                    >
                      <div className="mcm-v3-faq-collapse-inner">
                        <div className="mcm-v3-faq-body">
                          <p>{item.answer}</p>
                          {item.hasMatchCta && (
                            <button
                              type="button"
                              className="mcm-v3-faq-link"
                              tabIndex={isOpen ? 0 : -1}
                              onClick={onMatch}
                            >
                              <span>进入美赛组队</span>
                              <ArrowRight size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Enlarged Consultation QR Lightbox Modal */}
      <dialog
        ref={dialog}
        className="mcm-v3-qr-dialog"
        aria-labelledby="mcm-qr-dialog-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="mcm-v3-qr-dialog-inner">
          <div className="mcm-v3-qr-dialog-head">
            <div>
              <span className="mcm-v3-sec-kicker">WECHAT CONSULTATION</span>
              <h2 id="mcm-qr-dialog-title">微信扫码咨询</h2>
            </div>
            <button
              type="button"
              className="mcm-v3-dialog-close"
              onClick={() => dialog.current?.close()}
              aria-label="关闭二维码"
            >
              <X size={20} />
            </button>
          </div>
          <div className="mcm-v3-dialog-qr-wrap">
            <img
              src="/mcm/consultation.jpg"
              alt="美赛详细咨询微信二维码"
              width={681}
              height={667}
            />
          </div>
          <p className="mcm-v3-dialog-note">添加时可备注“美赛咨询”。</p>
          <a
            className="mcm-v3-btn-secondary mcm-v3-dialog-download"
            href="/mcm/consultation.jpg"
            download="美赛咨询二维码.jpg"
          >
            <Download size={15} aria-hidden="true" />
            <span>保存二维码到相册</span>
          </a>
        </div>
      </dialog>
    </section>
  );
}
