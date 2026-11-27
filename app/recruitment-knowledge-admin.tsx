"use client";
import RecruitmentFileAdmin from "./recruitment-file-admin";
import RecruitmentContactsAdmin from "./recruitment-contacts-admin";
import { FormEvent, useState } from "react";
import { clubApi } from "./club-admin";

type Entry = { id: string; title: string; content: string; published: number };
export default function RecruitmentKnowledgeAdmin({ entries, reload }: { entries: Entry[]; reload: () => Promise<void> }) {
  const [draft, setDraft] = useState({ id: "", title: "", content: "", published: false });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await clubApi("admin/recruitment-knowledge", "POST", draft);
      await reload();
      setMessage("知识条目已保存，发布内容将用于后续对话。");
      setDraft({ id: "", title: "", content: "", published: false });
    } catch (error) { setMessage(error instanceof Error ? error.message : "保存失败"); }
    finally { setBusy(false); }
  }
  return <><RecruitmentFileAdmin reload={reload} /><RecruitmentContactsAdmin /><div className="ic-recruitment-layout">
    <div className="ic-panel"><h3>招新知识库</h3><p>只有已发布的条目会发给千问。暂停条目可从后续回答依据中移除。</p>
      <button type="button" className="ic-button light" disabled={busy} onClick={() => setDraft({ id: "", title: "", content: "", published: false })}>新增条目</button>
      {entries.map(entry => <article className="ic-summary-row" key={entry.id}><div><strong>{entry.title}</strong><p>{entry.published ? "已发布" : "草稿 / 暂停"}</p></div><button type="button" className="ic-button light" disabled={busy} onClick={() => { setDraft({ ...entry, published: !!entry.published }); setMessage(""); }}>编辑</button></article>)}
    </div>
    <form className="ic-panel ic-bot-editor" onSubmit={save}><h3>{draft.id ? "编辑知识" : "新增知识"}</h3>
      <label>标题<input value={draft.title} maxLength={100} required onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
      <label>正文<textarea rows={10} value={draft.content} maxLength={5000} required onChange={event => setDraft({ ...draft, content: event.target.value })} /></label>
      <label className="ic-bot-consent"><input type="checkbox" checked={draft.published} onChange={event => setDraft({ ...draft, published: event.target.checked })} />发布，供招新 BOT 回答使用</label>
      <button className="ic-button" disabled={busy || !draft.title.trim() || !draft.content.trim()}>{busy ? "保存中…" : "保存条目"}</button>
      <p role="status">{message}</p>
    </form>
  </div></>;
}
