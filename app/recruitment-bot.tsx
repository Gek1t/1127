"use client";

import { CSSProperties, FormEvent, MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bot,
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
  RecruitmentContact,
  computePassCardLighting,
  getContactCategoryLabel,
  getContactShortLabel,
  selectPrimaryPassContact,
} from "./recruitment-pass-math";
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
  const [passContactId, setPassContactId] = useState<string | null>(null);
  const [passFlipped, setPassFlipped] = useState(false);
  const [passHover, setPassHover] = useState(false);
  const [pointerNorm, setPointerNorm] = useState<{ nx: number; ny: number }>({ nx: 0, ny: 0 });

  const contactDialog = useRef<HTMLDialogElement>(null);
  const passRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = contactDialog.current;
    if (activeContact && !dialog?.open) dialog?.showModal();
    if (!activeContact && dialog?.open) dialog.close();
  }, [activeContact]);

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
    <div className="ed-rc-page">
      {/* 1. Split Hero + Sculpted 3D Diagonally Tilted Brushed-Obsidian Member Pass */}
      <section className="ed-rc-hero" aria-labelledby="ed-rc-heading">
        <div className="ed-rc-container">
          <div className="ed-rc-hero-grid">
            <div className="ed-rc-hero-copy">
              <p className="ed-rc-kicker">西交利物浦大学 · 物联网社招新</p>
              <h1 id="ed-rc-heading" className="ed-rc-title">
                拿到你的物联网社
                <br />
                通行证。
              </h1>
              <p className="ed-rc-lead">
                无论你来自什么专业、是否零基础，只要对嵌入式硬件、AI 应用或动手实践充满好奇，这里都有实验台与一起造出真实作品的伙伴。
              </p>

              <div className="ed-rc-actions">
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
                      setPassFlipped(true);
                    } else {
                      scrollToContacts();
                    }
                  }}
                >
                  <span>直接扫码入群</span>
                </button>
              </div>

              <div className="ed-rc-meta-line" aria-label="社团实践方向">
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
                onClick={() => setPassFlipped((f) => !f)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPassFlipped((f) => !f);
                  }
                }}
              >
                <div className="ed-rc-pass-body" style={passVars}>
                  {/* Front Face: Brushed Obsidian-Titanium Pass */}
                  <div className="ed-rc-pass-face ed-rc-pass-front">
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
                  <div className="ed-rc-pass-face ed-rc-pass-back">
                    <div className="ed-rc-pass-brush" aria-hidden="true" />
                    <div className="ed-rc-pass-glare" aria-hidden="true" />

                    <div className="ed-rc-pass-back-top">
                      <span className="ed-rc-pass-back-label">SCAN TO JOIN</span>
                      {contacts.length > 1 && (
                        <div
                          className="ed-rc-pass-back-tabs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {contacts.slice(0, 4).map((item) => {
                            const selected = primaryPassContact?.id === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                className={`ed-rc-pass-tab${selected ? " active" : ""}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPassContactId(item.id);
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
                          <img
                            src={primaryPassContact.image}
                            alt={`${primaryPassContact.title}二维码`}
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="ed-rc-pass-back-info">
                          <strong>{primaryPassContact.title}</strong>
                          <p>{primaryPassContact.description}</p>
                          <div
                            className="ed-rc-pass-back-actions"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="ed-rc-pass-mini-btn"
                              onClick={() => setActiveContact(primaryPassContact)}
                            >
                              <QrCode size={13} aria-hidden="true" />
                              <span>放大二维码</span>
                            </button>
                            <button
                              type="button"
                              className="ed-rc-pass-mini-link"
                              onClick={scrollToContacts}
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

              <button
                type="button"
                className="ed-rc-pass-cue"
                onClick={() => setPassFlipped((f) => !f)}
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
      </section>

      {/* 2. Wide Editorial Q&A Desk (Left FAQ Index + Right 24h AI Recruitment Assistant) */}
      <section className="ed-rc-desk-section" id="recruitment-chat" aria-label="招新问答台">
        <div className="ed-rc-container">
          <div className="ed-rc-desk-card">
            {/* Left: Clean Numbered FAQ Index */}
            <aside className="ed-rc-faq-col">
              <div>
                <div className="ed-rc-col-head">
                  <span className="ed-rc-col-kicker">COMMON QUESTIONS · 快捷提问</span>
                  <h2>关于社团，大家最常问这些</h2>
                  <p>点选下方任一问题快速填入右侧对话框，也可以自由提问。</p>
                </div>

                <div className="ed-rc-faq-list" role="list">
                  {FAQ_QUESTIONS.map((text, idx) => (
                    <button
                      key={text}
                      type="button"
                      className="ed-rc-faq-item"
                      disabled={busy}
                      onClick={() => focusQuestion(text)}
                    >
                      <span className="ed-rc-faq-num">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span>{text}</span>
                      <ArrowUpRight size={15} className="ed-rc-faq-arrow" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>

              <a className="ed-rc-archive-link" href="#events">
                <div>
                  <strong>想先看看社团平时怎么玩？</strong>
                  <span>浏览机械臂工作坊、美赛实训与往期活动回顾</span>
                </div>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </aside>

            {/* Right: Live 24h AI Recruitment Assistant */}
            <div className="ed-rc-chat-col">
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
                          : "咨询服务暂不可用，可通过下方二维码联系负责人"}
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
                  咨询服务暂时不可用，你仍可翻转上方通行证或通过下方二维码直接联系社团负责人。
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
                      你好！我是物联网社招新助手。可以问我怎么入会、会费与时间投入、零基础如何上手硬件或 AI 项目，或者直接点选下方问题开始。
                    </div>
                    <div className="ed-rc-starters">
                      {["零基础可以加入吗？", "社团最近有哪些活动？", "加入社团需要交会费吗？"].map(
                        (text) => (
                          <button
                            type="button"
                            key={text}
                            className="ed-rc-starter-btn"
                            onClick={() => focusQuestion(text)}
                          >
                            {text}
                          </button>
                        ),
                      )}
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
                      rows={2}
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

      {/* 3. Deep Obsidian Official Contacts Band (Merges seamlessly into Attio Footer) */}
      <section
        className="ed-rc-contacts-band"
        id="recruitment-contacts"
        aria-labelledby="recruitment-contacts-title"
      >
        <div className="ed-rc-container">
          <div className="ed-rc-contacts-head">
            <div>
              <p className="ed-rc-contacts-kicker">OFFICIAL CONTACTS · 官方通道</p>
              <h2 id="recruitment-contacts-title">扫码联系社团与加入交流群</h2>
            </div>
            <p>
              想进一步了解入会流程、直接找社长聊聊项目想法，或关注近期工作坊推送，扫描下方对应二维码即可。
            </p>
          </div>

          {contacts.length > 0 ? (
            <div className="ed-rc-contacts-grid">
              {contacts.map((contact) => (
                <article
                  className={`ed-rc-contact-card${contact.id === "president" ? " featured" : ""}`}
                  key={contact.id}
                >
                  <div>
                    <span className="ed-rc-contact-cat">
                      {getContactCategoryLabel(contact.id)}
                    </span>
                    <h3>{contact.title}</h3>
                    <p>{contact.description}</p>
                  </div>

                  <button
                    type="button"
                    className="ed-rc-contact-qr-btn"
                    onClick={() => setActiveContact(contact)}
                    aria-label={`放大${contact.title}二维码`}
                  >
                    <img
                      src={contact.image}
                      alt={`${contact.title}二维码`}
                      width={160}
                      height={160}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  </button>

                  <div className="ed-rc-contact-foot">
                    <button
                      type="button"
                      className="ed-rc-contact-zoom"
                      onClick={() => setActiveContact(contact)}
                    >
                      <QrCode size={15} aria-hidden="true" />
                      <span>
                        {contact.id === "official"
                          ? "放大公众号二维码"
                          : contact.id === "group"
                            ? "放大入群二维码"
                            : "放大微信二维码"}
                      </span>
                    </button>

                    <div className="ed-rc-contact-links">
                      {contact.id === "official" &&
                        /^https:\/\/mp\.weixin\.qq\.com\//i.test(contact.link) && (
                          <a href={contact.link} target="_blank" rel="noopener noreferrer">
                            阅读公众号文章
                          </a>
                        )}
                      <a href={contact.image} download>
                        保存二维码
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="ed-rc-contacts-note">
              {ready === null ? "正在加载官方联系方式…" : "联系方式暂未加载，请稍后刷新重试。"}
            </p>
          )}

          <p className="ed-rc-contacts-note">
            <QrCode size={16} aria-hidden="true" />
            <span>
              电脑浏览用微信扫一扫，手机可点开放大后保存识别。若群二维码过期，请添加社长微信获取最新入群方式。
            </span>
          </p>
        </div>
      </section>

      {/* Enlarged QR Native Dialog */}
      <dialog
        ref={contactDialog}
        className="ed-rc-dialog"
        onClose={() => setActiveContact(null)}
        aria-labelledby="contact-dialog-title"
      >
        {activeContact && (
          <div className="ed-rc-dialog-inner">
            <div className="ed-rc-dialog-head">
              <h2 id="contact-dialog-title">{activeContact.title}</h2>
              <button
                type="button"
                className="ed-rc-dialog-close"
                aria-label="关闭二维码弹窗"
                onClick={() => setActiveContact(null)}
                autoFocus
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="ed-rc-dialog-qr">
              <img
                src={activeContact.image}
                alt={`${activeContact.title}二维码`}
                width={300}
                height={300}
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="ed-rc-dialog-tips">
              <p>
                <strong>电脑浏览：</strong>打开手机微信，用「扫一扫」扫描上方二维码。
              </p>
              <p>
                <strong>手机浏览：</strong>保存图片后，在微信「扫一扫」相册中选择识别。
              </p>
              {activeContact.id === "group" && (
                <p>群二维码失效时，请返回联系社长获取最新入群方式。</p>
              )}
            </div>

            <div className="ed-rc-dialog-actions">
              <a className="ed-rc-btn-primary" href={activeContact.image} download>
                <Download size={15} aria-hidden="true" />
                <span>保存二维码图片</span>
              </a>
              <a
                className="ed-rc-pass-mini-link"
                href={activeContact.image}
                target="_blank"
                rel="noopener noreferrer"
              >
                打开原图
              </a>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
