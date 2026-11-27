"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Bot, CalendarDays, Cpu, Loader2, MessageCircle, QrCode, RotateCcw, Send, Sparkles, Users } from "lucide-react";
import { clubApi } from "./club-admin";

type Contact = { id: string; title: string; description: string; image: string; link: string };
type Source = { id: string; title: string; number: number };
type Message = { role: "user" | "assistant"; content: string; sources?: Source[] };
const questions = ["不是物联网专业也能加入吗？", "零基础可以加入吗？", "现在还能报名吗？", "加入社团需要交会费吗？", "社团平时有哪些活动？"];

export default function RecruitmentBot({
  initialQuestion = "",
  onInitialQuestionConsumed,
}: {
  initialQuestion?: string;
  onInitialQuestionConsumed?: () => void;
}) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [activeContact, setActiveContact] = useState<Contact | null>(null);
  const contactDialog = useRef<HTMLDialogElement>(null);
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
    setQuestion(initialQuestion);
    const timer = window.setTimeout(() => {
      document.getElementById("recruitment-chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
      questionInput.current?.focus({ preventScroll: true });
      onInitialQuestionConsumed?.();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [initialQuestion, onInitialQuestionConsumed]);
  useEffect(() => {
    let current = true;
    clubApi("recruitment-bot").then(data => { if (current) { setReady(data.ready); setContacts(data.contacts ?? []); } })
      .catch(() => { if (current) { setReady(false); setError("暂时无法连接招新服务，请稍后重试"); } });
    return () => { current = false; };
  }, []);
  useEffect(() => { if (messages.length || busy) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [messages, busy]);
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
        consent, messages: history.map(({ role, content }) => ({ role, content })),
      });
      setMessages([...history, { role: "assistant", content: response.answer, sources: response.sources }]);
    } catch (error) {
      setMessages(history.slice(0, -1));
      setQuestion(text);
      setError(error instanceof Error ? error.message : "发送失败，请重试");
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }
  const focusQuestion = (text?: string) => {
    if (text) setQuestion(text);
    document.getElementById("recruitment-chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
    questionInput.current?.focus({ preventScroll: true });
  };
  return (
    <section className="ic-section ic-recruitment ic-recruitment-v2">
      <header className="ic-recruit-hero">
        <div className="ic-recruit-intro">
          <span className="ic-recruit-eyebrow">物联网社 · 招新</span>
          <h1>欢迎加入<br />物联网社</h1>
          <p>想学硬件、写程序，或找队友一起参加比赛？<br className="ic-recruit-desktop-break" />这里有项目实践、技术交流，也有一起动手的同学。</p>
          <div className="ic-recruit-actions">
            <button className="ic-button ic-recruit-primary" onClick={() => document.getElementById("recruitment-contacts")?.scrollIntoView({ behavior: "smooth", block: "start" })}><Users size={19} aria-hidden="true" />咨询入会</button>
            <button className="ic-recruit-secondary" onClick={() => focusQuestion()}><MessageCircle size={19} aria-hidden="true" />问问招新 BOT</button>
          </div>
          <div className="ic-recruit-interests"><span>智能硬件</span><span>应用开发</span><span>项目协作</span><span>竞赛组队</span></div>
        </div>
        <div className="ic-recruit-invitation">
          <div className="ic-recruit-invitation-head"><Cpu size={30} strokeWidth={1.4} aria-hidden="true" /><span>加入我们</span></div>
          <strong>加入之前，<br />你可能想问……</strong>
          <div className="ic-bot-questions">{["不是物联网专业也能加入吗？", "零基础可以加入吗？", "现在还能报名吗？"].map(text => <button key={text} type="button" onClick={() => focusQuestion(text)}>{text}<MessageCircle size={16} aria-hidden="true" /></button>)}</div>
          <p>也可以直接加社长微信，聊聊你感兴趣的方向。</p>
        </div>
      </header>
      <div className="ic-recruit-section-heading" id="recruitment-chat">
        <div><span className="ic-recruit-eyebrow">招新咨询</span><h2>关于社团，你想了解什么？</h2></div>
        <p>招新助手可以回答入会、活动和项目相关的问题。</p>
      </div>
      <div className="ic-recruitment-layout">
        <aside className="ic-recruit-sidebar">
          <div className="ic-recruit-sidebar-title"><Sparkles size={19} aria-hidden="true" /><h3>常见问题</h3></div>
          <p>点选问题后发送，也可以自己输入。</p>
          <div className="ic-bot-questions">{questions.map(text => (
            <button key={text} type="button" onClick={() => focusQuestion(text)} disabled={busy}>{text}<MessageCircle size={16} aria-hidden="true" /></button>
          ))}</div>
          <div className="ic-recruit-activity-note"><CalendarDays size={22} aria-hidden="true" /><div><h3>社团平时做些什么？</h3><p>看看机械臂制作和数学建模交流的活动回顾。</p><a className="ic-text-link" href="#events">查看往期活动</a></div></div>
        </aside>
        <div className="ic-panel ic-bot-chat">
          <div className="ic-bot-toolbar">
            <div className="ic-recruit-bot-identity"><span className="ic-recruit-bot-avatar"><Bot size={24} aria-hidden="true" /></span><div><h2>招新 BOT</h2><span>{ready === null ? "正在连接咨询服务" : ready ? "可以回答入会和社团活动相关问题" : "暂不可用，可联系下方社团负责人"}</span></div></div>
            <button type="button" className="ic-recruit-reset" disabled={busy || !messages.length} onClick={() => { setMessages([]); setError(""); }}><RotateCcw size={16} aria-hidden="true" /><span>新对话</span></button>
          </div>
          {ready === false && <p role="status" className="ic-callout">咨询服务暂时不可用。你仍可通过下方二维码联系社团。</p>}
          <div className="ic-bot-transcript" role="log" aria-label="招新咨询对话" aria-live="polite" aria-busy={busy}>
            {!messages.length && !busy && <div className="ic-bot-welcome"><span className="ic-recruit-welcome-icon"><MessageCircle size={29} strokeWidth={1.5} aria-hidden="true" /></span><h3>你好，有什么想了解的？</h3><p>可以问我怎么入会、有哪些活动，<br />或者从下面的问题开始。</p><div className="ic-recruit-starters">{["零基础可以加入吗？", "社团最近有哪些活动？"].map(text => <button type="button" key={text} onClick={() => focusQuestion(text)}>{text}</button>)}</div></div>}
            {messages.map((message, index) => (
              <article className={"ic-bot-message " + message.role} key={index}>
                <strong>{message.role === "user" ? "你" : "招新 BOT"}</strong>
                <p>{message.content}</p>
                {!!message.sources?.length && <details><summary>查看回答依据</summary><ul>{message.sources.map(source => <li key={source.id}>[{source.number}] {source.title}</li>)}</ul></details>}
              </article>
            ))}
            {busy && <p className="ic-recruit-thinking" role="status"><Loader2 size={18} aria-hidden="true" />正在查阅社团资料…</p>}
            <div ref={end} />
          </div>
          <form onSubmit={send} className="ic-recruit-composer">
            <label className="ic-bot-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} /><span>我同意将本轮对话发送至 qianwenaiapi.com 提供的千问兼容服务，用于回答咨询。</span></label>
            <div className="ic-recruit-input-wrap"><label htmlFor="recruitment-question">你想了解什么？</label><textarea ref={questionInput} id="recruitment-question" rows={2} maxLength={1500} value={question} onChange={event => setQuestion(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="例如：怎么加入社团？最近有什么活动？" disabled={busy} /><div className="ic-bot-compose"><span>{question.length}/1500</span><button type="submit" className="ic-button" disabled={busy || !consent || ready !== true || !question.trim()}>{busy ? <Loader2 size={17} aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}{busy ? "回答中" : "发送问题"}</button></div></div>
            <p className="ic-recruit-compose-hint">{!consent ? "勾选上方授权后即可提问。" : "请勿填写密码、验证码等敏感信息。"}</p>
            {!!error && <p className="ic-error" role="alert">{error}</p>}
          </form>
        </div>
      </div>
      <section className="ic-recruitment-contacts" id="recruitment-contacts" aria-labelledby="recruitment-contacts-title">
        <div className="ic-recruit-section-heading"><div><span className="ic-recruit-eyebrow">联系方式</span><h2 id="recruitment-contacts-title">加入我们</h2></div><p>想报名或有其他问题，可以通过下面的方式联系我们。</p></div>
        <div className="ic-contact-grid">{contacts.map(contact => (
          <article className={"ic-panel ic-contact-card" + (contact.id === "president" ? " ic-contact-featured" : "")} key={contact.id}>
            <span className="ic-contact-category">{({ president: "入会咨询", official: "社团动态", treasury: "财务咨询", group: "咨询交流" } as Record<string, string>)[contact.id] || "联系社团"}</span>
            <h3>{contact.title}</h3><p>{contact.description}</p>
            <button type="button" className="ic-contact-qr-preview" onClick={() => setActiveContact(contact)} aria-label={"放大" + contact.title + "二维码"}><img src={contact.image} alt={contact.title + "二维码"} width={160} height={160} loading="lazy" /></button>
            <button type="button" className="ic-button light" onClick={() => setActiveContact(contact)}><QrCode size={16} aria-hidden="true" />{contact.id === "official" ? "查看公众号二维码" : contact.id === "group" ? "查看入群二维码" : "查看微信二维码"}</button>
            {contact.id === "official" && /^https:\/\/mp\.weixin\.qq\.com\//i.test(contact.link) && <a className="ic-text-link" href={contact.link} target="_blank" rel="noopener noreferrer">阅读公众号文章</a>}
            <a className="ic-text-link" href={contact.image} download>保存二维码</a>
          </article>
        ))}</div>
        {!contacts.length && <p className="ic-bot-note">{ready === null ? "正在加载联系方式…" : "联系方式暂未加载，请稍后刷新重试。"}</p>}
        <p className="ic-recruit-scan-note"><QrCode size={18} aria-hidden="true" /><span>电脑用微信扫一扫，手机可点开放大后保存识别。群二维码失效时，可联系社长获取最新入群方式。</span></p>
      </section>
      <dialog ref={contactDialog} className="ic-contact-dialog" onClose={() => setActiveContact(null)} aria-labelledby="contact-dialog-title">
        {activeContact && <div className="ic-contact-dialog-content">
          <div className="ic-bot-toolbar"><h2 id="contact-dialog-title">{activeContact.title}</h2><button type="button" className="ic-button light" onClick={() => setActiveContact(null)} autoFocus>关闭</button></div>
          <img src={activeContact.image} alt={activeContact.title + "二维码"} width={360} height={360} />
          <p><strong>电脑浏览：</strong>打开手机微信，用「扫一扫」扫描上方二维码。</p>
          <p><strong>手机浏览：</strong>长按图片保存，再打开微信「扫一扫」，从相册选择这张图片。在微信内也可尝试长按识别。</p>
          <a className="ic-button" href={activeContact.image} download>保存二维码图片</a>
          <a className="ic-text-link" href={activeContact.image} target="_blank" rel="noopener noreferrer">打开二维码原图</a>
          {activeContact.id === "group" && <p className="ic-bot-note">群二维码失效时，请返回联系社长获取最新入群方式。</p>}
        </div>}
      </dialog>
    </section>
  );
}
