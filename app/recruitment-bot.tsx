"use client";

import { CSSProperties, FormEvent, MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  ChevronDown,
  CornerRightUp,
  Cpu,
  Download,
  Loader2,
  QrCode,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { clubApi } from "./club-admin";
import {
  PASS_FLIP_DURATION_MS,
  RecruitmentContact,
  computeContactFanTransform,
  computePassCardLighting,
  getContactCategoryLabel,
  getContactFanAccent,
  getContactShortLabel,
  selectPrimaryPassContact,
  stepFanIndex,
} from "./recruitment-pass-math";
import {
  bindBidirectionalReveal,
  computeOpeningParallax,
  computeScrollProgress,
} from "../lib/scroll-choreography";
import "./recruitment-hub.css";

type Source = { id: string; title: string; number: number };
type Message = { role: "user" | "assistant"; content: string; sources?: Source[] };

const FAQ_QUESTIONS = [
  "不是物联网专业也能加入吗？",
  "零基础可以加入吗？",
  "现在还能报名吗？",
  "加入社团需要交会费吗？",
  "社团平时有哪些活动？",
];

export default function RecruitmentBot({
  initialQuestion = "",
  onInitialQuestionConsumed,
}: {
  initialQuestion?: string;
  onInitialQuestionConsumed?: () => void;
}) {
  const [contacts, setContacts] = useState<RecruitmentContact[]>([]);
  const [activeContact, setActiveContact] = useState<RecruitmentContact | null>(null);
  const [activeFanIndex, setActiveFanIndex] = useState(0);
  const [selectedFaqIndex, setSelectedFaqIndex] = useState(0);
  const [modalClosing, setModalClosing] = useState(false);
  const [modalSwitchSeq, setModalSwitchSeq] = useState(0);
  const [passContactId, setPassContactId] = useState<string | null>(null);
  const [passSwitchSeq, setPassSwitchSeq] = useState(0);
  const [tabPillStyle, setTabPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [passFlipped, setPassFlipped] = useState(false);
  const [passFlipping, setPassFlipping] = useState(false);
  const [passHover, setPassHover] = useState(false);
  const [pointerNorm, setPointerNorm] = useState<{ nx: number; ny: number }>({ nx: 0, ny: 0 });

  const pageRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const passRef = useRef<HTMLDivElement>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const flipTimerRef = useRef<number | null>(null);
  const modalCloseTimerRef = useRef<number | null>(null);
  const modalCloseBtnRef = useRef<HTMLButtonElement>(null);
  const modalTriggerRef = useRef<HTMLElement | null>(null);

  // Continuous 60fps scroll progress hairline + subtle opening-stage parallax
  useEffect(() => {
    if (typeof window === "undefined") return;
    const page = pageRef.current;
    if (!page) return;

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
      page.style.setProperty("--rc-stage-opacity", String(parallax.stageOpacity));
      page.style.setProperty("--rc-stage-scale", String(parallax.stageScale));
      page.style.setProperty("--rc-copy-y", `${parallax.copyShiftY}px`);
      page.style.setProperty("--rc-pass-y", `${parallax.visualShiftY}px`);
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
  }, []);

  // Bidirectional scroll choreography (glides up on scroll down, glides down on scroll up)
  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;

    return bindBidirectionalReveal({
      root: page,
      motionClass: "ed-rc-scroll-motion",
      revealSelector: "[data-rc-reveal]",
      revealedAttr: "data-rc-revealed",
      delayVar: "--rc-reveal-delay",
      batchDelayStepMs: 65,
      maxBatchDelayMs: 300,
      enterRatio: 0.93,
      topEnterRatio: 0.05,
      resetBufferPx: 24,
    });
  }, [contacts.length]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
      if (modalCloseTimerRef.current !== null) {
        window.clearTimeout(modalCloseTimerRef.current);
      }
    };
  }, []);

  const setPassFlippedSmooth = (next: boolean | ((prev: boolean) => boolean)) => {
    setPassFlipped((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      if (resolved !== prev) {
        setPassFlipping(true);
        if (flipTimerRef.current !== null) {
          window.clearTimeout(flipTimerRef.current);
        }
        flipTimerRef.current = window.setTimeout(() => {
          setPassFlipping(false);
          flipTimerRef.current = null;
        }, PASS_FLIP_DURATION_MS);
      }
      return resolved;
    });
  };

  const openContactModal = (contact: RecruitmentContact) => {
    if (document.activeElement instanceof HTMLElement) {
      modalTriggerRef.current = document.activeElement;
    }
    if (modalCloseTimerRef.current !== null) {
      window.clearTimeout(modalCloseTimerRef.current);
      modalCloseTimerRef.current = null;
    }
    setModalClosing(false);
    setModalSwitchSeq(0);
    setActiveContact(contact);
  };

  const closeContactModal = () => {
    if (!activeContact || modalClosing) return;
    setModalClosing(true);
    if (modalCloseTimerRef.current !== null) {
      window.clearTimeout(modalCloseTimerRef.current);
    }
    modalCloseTimerRef.current = window.setTimeout(() => {
      setActiveContact(null);
      setModalClosing(false);
      modalCloseTimerRef.current = null;
      modalTriggerRef.current?.focus({ preventScroll: true });
    }, 220);
  };

  const closeContactModalRef = useRef(closeContactModal);

  useEffect(() => {
    closeContactModalRef.current = closeContactModal;
  });

  const isModalMounted = Boolean(activeContact);

  useEffect(() => {
    if (!isModalMounted) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => {
      modalCloseBtnRef.current?.focus({ preventScroll: true });
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeContactModalRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isModalMounted]);

  const handleSelectModalContact = (next: RecruitmentContact, idx: number) => {
    if (next.id === activeContact?.id) return;
    setActiveContact(next);
    setModalSwitchSeq((seq) => seq + 1);
    setPassContactId(next.id);
    setActiveFanIndex(idx);
  };

  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState(initialQuestion);
  const [consent, setConsent] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const questionInput = useRef<HTMLTextAreaElement>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!initialQuestion) return;
    const timer = window.setTimeout(() => {
      setQuestion(initialQuestion);
      document
        .getElementById("recruitment-chat")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      questionInput.current?.focus({ preventScroll: true });
      onInitialQuestionConsumed?.();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [initialQuestion, onInitialQuestionConsumed]);

  useEffect(() => {
    let current = true;
    clubApi("recruitment-bot")
      .then((data) => {
        if (current) {
          setReady(data.ready);
          setContacts(data.contacts ?? []);
        }
      })
      .catch(() => {
        if (current) {
          setReady(false);
          setError("暂时无法连接招新服务，请稍后重试");
        }
      });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (messages.length || busy) {
      end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [messages, busy]);

  const passLighting = useMemo(
    () => computePassCardLighting(pointerNorm.nx, pointerNorm.ny, passFlipped, passHover),
    [pointerNorm.nx, pointerNorm.ny, passFlipped, passHover],
  );

  const primaryPassContact = useMemo(
    () => selectPrimaryPassContact(contacts, passContactId),
    [contacts, passContactId],
  );

  const visiblePassContacts = useMemo(() => contacts.slice(0, 4), [contacts]);
  const activePassContactId = primaryPassContact?.id ?? null;

  useEffect(() => {
    if (!activePassContactId) return;
    const updateIndicator = () => {
      const btn = tabButtonRefs.current[activePassContactId];
      if (!btn) return;
      setTabPillStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: btn.offsetWidth > 0,
      });
    };
    const frame = window.requestAnimationFrame(updateIndicator);
    window.addEventListener("resize", updateIndicator);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateIndicator);
    };
  }, [activePassContactId, visiblePassContacts.length]);

  const handleSelectPassContact = (nextId: string) => {
    if (nextId === activePassContactId) return;
    setPassContactId(nextId);
    setPassSwitchSeq((seq) => seq + 1);
  };

  const handlePassMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = passRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setPointerNorm({ nx, ny });
    if (!passHover) setPassHover(true);
  };

  const handlePassLeave = () => {
    setPassHover(false);
    setPointerNorm({ nx: 0, ny: 0 });
  };

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || inFlight.current || !consent || ready !== true) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    const text = question.trim();
    const history: Message[] = [...messages.slice(-10), { role: "user", content: text }];
    setMessages(history);
    setQuestion("");
    try {
      const response = await clubApi("recruitment-bot", "POST", {
        consent,
        messages: history.map(({ role, content }) => ({ role, content })),
      });
      setMessages([
        ...history,
        { role: "assistant", content: response.answer, sources: response.sources },
      ]);
    } catch (err) {
      setMessages(history.slice(0, -1));
      setQuestion(text);
      setError(err instanceof Error ? err.message : "发送失败，请重试");
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  const focusQuestion = (text?: string) => {
    if (text) setQuestion(text);
    document
      .getElementById("recruitment-chat")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    questionInput.current?.focus({ preventScroll: true });
  };

  const scrollToContacts = () => {
    document
      .getElementById("recruitment-contacts")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const passVars = {
    "--pass-rx": `${passLighting.rotateX}deg`,
    "--pass-ry": `${passLighting.rotateY}deg`,
    "--pass-rz": `${passLighting.rotateZ}deg`,
    "--glare-x": `${passLighting.glareX}%`,
    "--glare-y": `${passLighting.glareY}%`,
    "--rim-angle": `${passLighting.rimAngle}deg`,
    "--glare-opacity": String(passLighting.glareOpacity),
  } as CSSProperties;

  return (
    <div ref={pageRef} className="ed-rc-page">
      <div
        ref={progressBarRef}
        className="ed-scroll-progress"
        aria-hidden="true"
        style={{ transform: "scaleX(0)" }}
      />
      {/* 1. Split Hero + Sculpted 3D Diagonally Tilted Brushed-Obsidian Member Pass */}
      <section className="ed-rc-hero" aria-labelledby="ed-rc-heading">
        <div className="ed-rc-container">
          <div className="ed-rc-hero-grid">
            <div className="ed-rc-hero-copy">
              <p className="ed-rc-kicker ed-rc-enter ed-rc-enter-1">西交利物浦大学 · 物联网社招新</p>
              <h1 id="ed-rc-heading" className="ed-rc-title ed-rc-enter ed-rc-enter-2">
                拿到你的物联网社
                <br />
                通行证。
              </h1>
              <p className="ed-rc-lead ed-rc-enter ed-rc-enter-3">
                无论你来自什么专业、是否零基础，只要对嵌入式硬件、AI 应用或动手实践充满好奇，这里都有实验台与一起造出真实作品的伙伴。
              </p>

              <div className="ed-rc-actions ed-rc-enter ed-rc-enter-4">
                <button
                  type="button"
                  className="ed-rc-btn-primary"
                  onClick={() => focusQuestion()}
                >
                  <span>问问招新助手</span>
                </button>
                <button
                  type="button"
                  className="ed-rc-btn-outline"
                  onClick={() => {
                    if (!passFlipped && primaryPassContact) {
                      setPassFlippedSmooth(true);
                    } else {
                      scrollToContacts();
                    }
                  }}
                >
                  <span>直接扫码入群</span>
                </button>
              </div>

              <div className="ed-rc-meta-line ed-rc-enter ed-rc-enter-5" aria-label="社团实践方向">
                <span>智能硬件</span>
                <span className="ed-rc-meta-sep" aria-hidden="true">
                  ·
                </span>
                <span>应用开发</span>
                <span className="ed-rc-meta-sep" aria-hidden="true">
                  ·
                </span>
                <span>项目协作</span>
                <span className="ed-rc-meta-sep" aria-hidden="true">
                  ·
                </span>
                <span>竞赛组队</span>
              </div>
            </div>

            {/* Interactive 3D Diagonally Tilted Member Pass */}
            <div
              className="ed-rc-pass-stage"
              data-flipped={passFlipped ? "true" : "false"}
              data-flipping={passFlipping ? "true" : "false"}
              data-hovering={passHover ? "true" : "false"}
            >
              <div className="ed-rc-pass-shadow" aria-hidden="true" />

              <div
                ref={passRef}
                className="ed-rc-pass-hitbox"
                role="button"
                tabIndex={0}
                aria-pressed={passFlipped}
                aria-label={
                  passFlipped
                    ? "点击翻转回物联网社成员通行证正面"
                    : "点击翻转物联网社 2026 成员通行证查看招新二维码"
                }
                onMouseMove={handlePassMove}
                onMouseLeave={handlePassLeave}
                onClick={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (
                    target?.closest(
                      "button, a, .ed-rc-pass-back-top, .ed-rc-pass-back-tabs, .ed-rc-pass-back-actions",
                    )
                  ) {
                    return;
                  }
                  setPassFlippedSmooth((f) => !f);
                }}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPassFlippedSmooth((f) => !f);
                  }
                }}
              >
                <div className="ed-rc-pass-flip-in">
                <div className="ed-rc-pass-body" style={passVars}>
                  {/* Front Face: Brushed Obsidian-Titanium Pass */}
                  <div
                    className="ed-rc-pass-face ed-rc-pass-front"
                    aria-hidden={passFlipped}
                  >
                    <div className="ed-rc-pass-brush" aria-hidden="true" />
                    <div className="ed-rc-pass-glare" aria-hidden="true" />

                    <div className="ed-rc-pass-chip-art" aria-hidden="true">
                      <div className="ed-rc-chip-pins-h" />
                      <div className="ed-rc-chip-pins-v" />
                      <div className="ed-rc-chip-outer">
                        <Cpu size={24} strokeWidth={1.35} />
                      </div>
                    </div>

                    <div className="ed-rc-pass-front-head">
                      <span className="ed-rc-pass-brand">IOT COMPETE CLUB · 2026</span>
                      <span className="ed-rc-pass-subbrand">MEMBER PASS</span>
                    </div>

                    <div className="ed-rc-pass-front-foot">
                      <div className="ed-rc-pass-engrave">
                        <strong>西交利物浦大学 · 物联网社</strong>
                        <span>BRUSHED OBSIDIAN · ALL MAJORS WELCOME</span>
                      </div>
                      <span className="ed-rc-pass-flip-badge">
                        <QrCode size={14} aria-hidden="true" />
                        <span>翻转扫码</span>
                      </span>
                    </div>
                  </div>

                  {/* Back Face: Straightened Scannable QR Contact */}
                  <div
                    className="ed-rc-pass-face ed-rc-pass-back"
                    aria-hidden={!passFlipped}
                  >
                    <div className="ed-rc-pass-brush" aria-hidden="true" />
                    <div className="ed-rc-pass-glare" aria-hidden="true" />

                    <div
                      className="ed-rc-pass-back-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="ed-rc-pass-back-label">SCAN TO JOIN</span>
                      {visiblePassContacts.length > 1 && (
                        <div
                          className="ed-rc-pass-back-tabs"
                          data-pill-ready={tabPillStyle.ready ? "true" : "false"}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {tabPillStyle.ready && (
                            <span
                              className="ed-rc-pass-tab-pill"
                              aria-hidden="true"
                              style={{
                                width: `${tabPillStyle.width}px`,
                                transform: `translate3d(${tabPillStyle.left}px, 0, 0)`,
                              }}
                            />
                          )}
                          {visiblePassContacts.map((item) => {
                            const selected = activePassContactId === item.id;
                            return (
                              <button
                                key={item.id}
                                ref={(el) => {
                                  tabButtonRefs.current[item.id] = el;
                                }}
                                type="button"
                                tabIndex={passFlipped ? 0 : -1}
                                aria-pressed={selected}
                                className={`ed-rc-pass-tab${selected ? " active" : ""}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectPassContact(item.id);
                                }}
                              >
                                {getContactShortLabel(item)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {primaryPassContact ? (
                      <div className="ed-rc-pass-back-main">
                        <div className="ed-rc-pass-qr-frame">
                          {passSwitchSeq > 0 && (
                            <span
                              key={`ring-${passSwitchSeq}`}
                              className="ed-rc-pass-qr-ring"
                              aria-hidden="true"
                            />
                          )}
                          <div className="ed-rc-pass-qr-stack">
                            {visiblePassContacts.map((item) => {
                              const isActive = item.id === primaryPassContact.id;
                              return (
                                <img
                                  key={item.id}
                                  src={item.image}
                                  alt={`${item.title}二维码`}
                                  aria-hidden={!isActive}
                                  className={`ed-rc-pass-qr-img${isActive ? " active" : ""}`}
                                  referrerPolicy="no-referrer"
                                />
                              );
                            })}
                          </div>
                          {passSwitchSeq > 0 && (
                            <span
                              key={`sweep-${passSwitchSeq}`}
                              className="ed-rc-pass-qr-sweep"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="ed-rc-pass-back-info">
                          <div
                            key={`${primaryPassContact.id}-${passSwitchSeq}`}
                            className={`ed-rc-pass-back-copy${passSwitchSeq > 0 ? " animated" : ""}`}
                          >
                            <strong>{primaryPassContact.title}</strong>
                            <p>{primaryPassContact.description}</p>
                          </div>
                          <div
                            className="ed-rc-pass-back-actions"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              tabIndex={passFlipped ? 0 : -1}
                              className="ed-rc-pass-mini-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                openContactModal(primaryPassContact);
                              }}
                            >
                              <QrCode size={13} aria-hidden="true" />
                              <span>放大二维码</span>
                            </button>
                            <button
                              type="button"
                              tabIndex={passFlipped ? 0 : -1}
                              className="ed-rc-pass-mini-link"
                              onClick={(e) => {
                                e.stopPropagation();
                                scrollToContacts();
                              }}
                            >
                              全部联系方式
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="ed-rc-pass-back-info">
                        <strong>{ready === null ? "正在加载招新二维码…" : "查看下方官方联系方式"}</strong>
                        <p>下滑可查看社长微信、招新交流群与公众号二维码。</p>
                      </div>
                    )}
                  </div>
                </div>
                </div>
              </div>

              <button
                type="button"
                className="ed-rc-pass-cue ed-rc-enter ed-rc-enter-6"
                onClick={() => setPassFlippedSmooth((f) => !f)}
              >
                {passFlipped ? (
                  <RefreshCw size={13.5} aria-hidden="true" />
                ) : (
                  <CornerRightUp size={14} aria-hidden="true" />
                )}
                <span>{passFlipped ? "点击翻回通行证正面" : "点击翻转查看招新二维码"}</span>
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="ed-rc-scroll-cue"
          onClick={() => focusQuestion()}
        >
          <span>向下滑动 · 咨询招新助手</span>
          <ChevronDown size={15} className="ed-rc-scroll-cue-icon" aria-hidden="true" />
        </button>
      </section>

      {/* 2. Open Editorial Q&A Split (Left Sticky FAQ Rail + Right Prism-Rimmed AI Plate) */}
      <section className="ed-rc-desk-section" id="recruitment-chat" aria-label="招新问答台">
        <div className="ed-rc-container">
          <div className="ed-rc-qa-grid">
            {/* Left: Open Editorial FAQ Index directly on Alabaster Paper */}
            <aside className="ed-rc-faq-col">
              <div className="ed-rc-col-head" data-rc-reveal="up">
                <span className="ed-rc-col-kicker">COMMON QUESTIONS · 招新问答</span>
                <h2>
                  关于社团，
                  <br />
                  直接问招新助手。
                </h2>
                <p>点选下方高频问题快速填入对话框，也可以自由提问入会流程、项目方向与时间投入。</p>
              </div>

              <div className="ed-rc-faq-list" role="list">
                {FAQ_QUESTIONS.map((text, idx) => {
                  const isActive = selectedFaqIndex === idx;
                  return (
                    <button
                      key={text}
                      type="button"
                      className={`ed-rc-faq-item${isActive ? " active" : ""}`}
                      data-rc-reveal="up"
                      disabled={busy}
                      onClick={() => {
                        setSelectedFaqIndex(idx);
                        focusQuestion(text);
                      }}
                    >
                      <span className="ed-rc-faq-num">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span>{text}</span>
                      {isActive ? (
                        <ArrowRight size={15} className="ed-rc-faq-arrow" aria-hidden="true" />
                      ) : (
                        <ArrowUpRight size={15} className="ed-rc-faq-arrow" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>

              <a className="ed-rc-archive-inline" href="#events" data-rc-reveal="up">
                <span>浏览往期机械臂工作坊与活动回顾</span>
                <ArrowRight size={15} aria-hidden="true" />
              </a>
            </aside>

            {/* Right: Pure-White Elevated Prism-Rimmed AI Recruitment Assistant */}
            <div className="ed-rc-chat-col" data-rc-reveal="scale">
              <div className="ed-rc-chat-bar">
                <div className="ed-rc-chat-identity">
                  <span className="ed-rc-chat-avatar" aria-hidden="true">
                    <Bot size={20} />
                  </span>
                  <div>
                    <h2>物联网社招新助手</h2>
                    <span className="ed-rc-chat-status">
                      {ready === null
                        ? "正在连接咨询服务…"
                        : ready
                          ? "24 小时在线 · 回答入会、项目与竞赛相关问题"
                          : "咨询服务暂不可用，可通过下方官方通道联系负责人"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="ed-rc-reset-btn"
                  disabled={busy || !messages.length}
                  onClick={() => {
                    setMessages([]);
                    setError("");
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>新对话</span>
                </button>
              </div>

              {ready === false && (
                <p role="status" className="ed-rc-offline-note">
                  咨询服务暂时不可用，你仍可翻转上方通行证或通过下方官方通道直接联系社团负责人。
                </p>
              )}

              <div
                className="ed-rc-transcript"
                role="log"
                aria-label="招新咨询对话"
                aria-live="polite"
                aria-busy={busy}
              >
                {!messages.length && !busy && (
                  <div className="ed-rc-welcome">
                    <div className="ed-rc-welcome-bubble">
                      你好！我是物联网社招新助手。可以问我怎么入会、会费与时间投入、零基础如何上手硬件或 AI 项目，或者直接点选左侧问题开始。
                    </div>
                  </div>
                )}

                {messages.map((message, index) => (
                  <article className={`ed-rc-msg ${message.role}`} key={index}>
                    <span className="ed-rc-msg-role">
                      {message.role === "user" ? "YOU" : "招新助手"}
                    </span>
                    <p className="ed-rc-msg-body">{message.content}</p>
                    {!!message.sources?.length && (
                      <details className="ed-rc-sources">
                        <summary>查看回答依据（{message.sources.length}）</summary>
                        <ul>
                          {message.sources.map((source) => (
                            <li key={source.id}>
                              [{source.number}] {source.title}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </article>
                ))}

                {busy && (
                  <p className="ed-rc-thinking" role="status">
                    <Loader2 size={16} className="ed-rc-spin" aria-hidden="true" />
                    <span>正在查阅社团招新资料…</span>
                  </p>
                )}
                <div ref={end} />
              </div>

              <form onSubmit={send} className="ed-rc-composer">
                <label className="ed-rc-consent-row">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                    disabled={busy}
                  />
                  <span>
                    我同意将本轮对话发送至 qianwenaiapi.com 提供的千问兼容服务，用于回答咨询。
                  </span>
                </label>

                <div className="ed-rc-input-box">
                  <label htmlFor="recruitment-question" className="ed-sr-only">
                    输入你想咨询的问题
                  </label>
                  <div className="ed-rc-input-top">
                    <span className="ed-rc-input-slash" aria-hidden="true">
                      /
                    </span>
                    <textarea
                      ref={questionInput}
                      id="recruitment-question"
                      rows={3}
                      maxLength={1500}
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          (event.ctrlKey || event.metaKey) &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      placeholder="例如：怎么加入社团？非物联网专业可以报哪些项目？"
                      disabled={busy}
                    />
                  </div>
                  <div className="ed-rc-input-foot">
                    <span className="ed-rc-char-count">{question.length} / 1500</span>
                    <button
                      type="submit"
                      className="ed-rc-send-btn"
                      disabled={busy || !consent || ready !== true || !question.trim()}
                    >
                      {busy ? (
                        <Loader2 size={15} className="ed-rc-spin" aria-hidden="true" />
                      ) : (
                        <Send size={15} aria-hidden="true" />
                      )}
                      <span>{busy ? "回答中" : "发送问题"}</span>
                    </button>
                  </div>
                </div>

                <p className="ed-rc-compose-hint">
                  {!consent
                    ? "勾选上方授权后即可发送问题（支持 Ctrl / Cmd + Enter 快捷发送）。"
                    : "请勿填写密码、验证码等敏感信息。"}
                </p>
                {!!error && (
                  <p className="ed-rc-error" role="alert">
                    {error}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Pure-White 3D Kinetic Fan Deck Official Contacts (Echoes Events Hub, clean separation from Dark Footer) */}
      <section
        className="ed-rc-contacts-band"
        id="recruitment-contacts"
        aria-labelledby="recruitment-contacts-title"
      >
        <div className="ed-rc-container">
          <div className="ed-rc-contacts-head" data-rc-reveal="up">
            <p className="ed-rc-contacts-kicker">OFFICIAL CONTACTS · 官方通道</p>
            <h2 id="recruitment-contacts-title">扫码联系社团与加入交流群。</h2>
            <p>
              点击左右卡片或下方切换对应官方通道，支持直接扫码、放大查看与保存图片。
            </p>
          </div>

          {contacts.length > 0 ? (
            <>
              <div
                className="ed-rc-fan-stage"
                data-rc-reveal="fan"
                role="region"
                aria-roledescription="carousel"
                aria-label="官方联系二维码扇形展台"
              >
                <div
                  className="ed-rc-fan-viewport"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (contacts.length <= 1) return;
                    if (event.key === "ArrowLeft") {
                      event.preventDefault();
                      setActiveFanIndex((prev) => stepFanIndex(prev, -1, contacts.length));
                    } else if (event.key === "ArrowRight") {
                      event.preventDefault();
                      setActiveFanIndex((prev) => stepFanIndex(prev, 1, contacts.length));
                    }
                  }}
                >
                  {contacts.map((contact, idx) => {
                    const safeActive = activeFanIndex % contacts.length;
                    const slot = computeContactFanTransform(idx, safeActive, contacts.length);
                    const accent = getContactFanAccent(contact.id);
                    const fanVars = {
                      "--fan-tx": `${slot.translateX}px`,
                      "--fan-ty": `${slot.translateY}px`,
                      "--fan-rot": `${slot.rotateZ}deg`,
                      "--fan-scale": String(slot.scale),
                      "--fan-op": String(slot.opacity),
                      "--fan-z": String(slot.zIndex),
                    } as CSSProperties;

                    return (
                      <article
                        key={contact.id}
                        className={`ed-rc-fan-card${slot.isActive ? " is-active" : ""}`}
                        data-accent={accent}
                        data-offset={slot.offset}
                        style={fanVars}
                        onClick={() => {
                          if (!slot.isActive) {
                            setActiveFanIndex(idx);
                          }
                        }}
                      >
                        <div className="ed-rc-fan-card-head">
                          <div className="ed-rc-fan-meta">
                            <span className="ed-rc-fan-cat">
                              {getContactCategoryLabel(contact.id)}
                            </span>
                            <span className="ed-rc-fan-num">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                          </div>
                          <h3>{contact.title}</h3>
                          <p>{contact.description}</p>
                        </div>

                        <button
                          type="button"
                          className="ed-rc-fan-qr-well"
                          tabIndex={slot.isActive ? 0 : -1}
                          aria-label={
                            slot.isActive
                              ? `放大${contact.title}二维码`
                              : `将${contact.title}切至居中`
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            if (slot.isActive) {
                              openContactModal(contact);
                            } else {
                              setActiveFanIndex(idx);
                            }
                          }}
                        >
                          <img
                            src={contact.image}
                            alt={`${contact.title}二维码`}
                            width={176}
                            height={176}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        </button>

                        <div className="ed-rc-fan-foot">
                          {slot.isActive ? (
                            <>
                              <button
                                type="button"
                                className="ed-rc-fan-action-primary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openContactModal(contact);
                                }}
                              >
                                <span>放大二维码</span>
                                <ArrowUpRight size={14} aria-hidden="true" />
                              </button>
                              <div className="ed-rc-fan-foot-links">
                                <a
                                  className="ed-rc-fan-action-sec"
                                  href={contact.image}
                                  download
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  保存图片
                                </a>
                                {contact.id === "official" &&
                                  /^https:\/\/mp\.weixin\.qq\.com\//i.test(contact.link) && (
                                    <a
                                      className="ed-rc-fan-action-sec"
                                      href={contact.link}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      文章
                                    </a>
                                  )}
                              </div>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="ed-rc-fan-action-switch"
                              tabIndex={-1}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveFanIndex(idx);
                              }}
                            >
                              <span>点击切至居中</span>
                              <ArrowUpRight size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              <div className="ed-rc-fan-pills-wrap" data-rc-reveal="up">
                <div className="ed-rc-fan-pills" role="tablist" aria-label="切换官方联系通道">
                  {contacts.map((contact, idx) => {
                    const isSelected = idx === activeFanIndex % contacts.length;
                    return (
                      <button
                        key={contact.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        className={`ed-rc-fan-pill${isSelected ? " active" : ""}`}
                        onClick={() => setActiveFanIndex(idx)}
                      >
                        {contact.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <p className="ed-rc-contacts-note">
              {ready === null ? "正在加载官方联系方式…" : "联系方式暂未加载，请稍后刷新重试。"}
            </p>
          )}

          <p className="ed-rc-contacts-note" data-rc-reveal="up">
            <QrCode size={15} aria-hidden="true" />
            <span>若群二维码过期，请添加社长微信获取最新入群方式。</span>
          </p>
        </div>
      </section>

      {/* 4. Editorial Split Sheet Enlarged QR Modal (Plan B with Smooth Entrance/Exit Motion) */}
      {activeContact && (() => {
        const activeModalIdx = Math.max(
          0,
          contacts.findIndex((item) => item.id === activeContact.id),
        );
        const totalChannels = Math.max(1, contacts.length);
        const indexLabel = `${String(activeModalIdx + 1).padStart(2, "0")} / ${String(totalChannels).padStart(2, "0")}`;

        return (
          <div
            className={`ed-rc-sheet-backdrop${modalClosing ? " is-closing" : ""}`}
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                closeContactModal();
              }
            }}
          >
            <div
              className={`ed-rc-sheet${modalClosing ? " is-closing" : ""}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="contact-dialog-title"
            >
              <div className="ed-rc-sheet-left">
                <div
                  key={`qr-${activeContact.id}-${modalSwitchSeq}`}
                  className={`ed-rc-sheet-qr-frame${modalSwitchSeq > 0 ? " is-switching" : ""}`}
                >
                  <img
                    src={activeContact.image}
                    alt={`${activeContact.title}二维码`}
                    width={240}
                    height={240}
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="ed-rc-sheet-caption">
                  SCAN VIA WECHAT · {indexLabel}
                </span>
              </div>

              <div className="ed-rc-sheet-right">
                <div className="ed-rc-sheet-top-wrap">
                  <div className="ed-rc-sheet-top">
                    <div
                      key={`head-${activeContact.id}-${modalSwitchSeq}`}
                      className={`ed-rc-sheet-heading${modalSwitchSeq > 0 ? " is-switching" : ""}`}
                    >
                      <span className="ed-rc-sheet-kicker">
                        {getContactCategoryLabel(activeContact.id)} · OFFICIAL
                      </span>
                      <h2 id="contact-dialog-title">{activeContact.title}</h2>
                    </div>
                    <button
                      ref={modalCloseBtnRef}
                      type="button"
                      className="ed-rc-sheet-close"
                      aria-label="关闭二维码弹窗"
                      onClick={closeContactModal}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                  <p
                    key={`desc-${activeContact.id}-${modalSwitchSeq}`}
                    className={`ed-rc-sheet-desc${modalSwitchSeq > 0 ? " is-switching" : ""}`}
                  >
                    {activeContact.description}
                    {activeContact.id === "group"
                      ? "，若群码过期可下方切换联系社长获取最新入群方式。"
                      : "。"}
                  </p>
                </div>

                <div className="ed-rc-sheet-bottom">
                  {contacts.length > 1 && (
                    <div
                      className="ed-rc-sheet-switcher"
                      role="tablist"
                      aria-label="切换官方二维码通道"
                    >
                      {contacts.map((contact, idx) => {
                        const isCurrent = contact.id === activeContact.id;
                        return (
                          <button
                            key={contact.id}
                            type="button"
                            role="tab"
                            aria-selected={isCurrent}
                            className={`ed-rc-sheet-chip${isCurrent ? " active" : ""}`}
                            onClick={() => handleSelectModalContact(contact, idx)}
                          >
                            {getContactShortLabel(contact)}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="ed-rc-sheet-actions">
                    <a
                      className="ed-rc-sheet-btn-primary"
                      href={activeContact.image}
                      download
                    >
                      <Download size={15} aria-hidden="true" />
                      <span>保存二维码图片</span>
                    </a>
                    <a
                      className="ed-rc-sheet-link"
                      href={activeContact.image}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>打开原图</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
