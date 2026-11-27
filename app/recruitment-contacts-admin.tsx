"use client";
import { useEffect, useState } from "react";
import { clubApi } from "./club-admin";

type Contact = { id: string; title: string; image: string; link: string };
export default function RecruitmentContactsAdmin() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [draft, setDraft] = useState<Contact | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    clubApi("admin/recruitment-contacts").then(rows => { if (active) setContacts(rows); })
      .catch(error => { if (active) setMessage(error.message); });
    return () => { active = false; };
  }, []);
  async function save() {
    if (!draft) return;
    setBusy(true);
    setMessage("");
    try {
      await clubApi("admin/recruitment-contacts", "POST", { id: draft.id, image: draft.image, link: draft.link });
      setContacts(rows => rows.map(row => row.id === draft.id ? draft : row));
      setDraft(null);
      setMessage("二维码和跳转链接已更新。");
    } catch (error) { setMessage(error instanceof Error ? error.message : "保存失败"); }
    finally { setBusy(false); }
  }
  return <section className="ic-panel ic-recruitment-contacts">
    <h3>招新联系入口</h3><p>可随时更换四张二维码，尤其是会过期的咨询群二维码。替换图片时请同时更新跳转链接，或留空以仅显示二维码。</p>
    <div className="ic-contact-grid">{contacts.map(contact => <article key={contact.id}>
      <h4>{contact.title}</h4><img src={contact.image} width={140} height={140} alt={contact.title + "当前二维码"} />
      <button type="button" className="ic-button light" disabled={busy} onClick={() => { setDraft({ ...contact }); setMessage(""); }}>更新二维码 / 链接</button>
    </article>)}</div>
    {draft && <div className="ic-bot-editor">
      <h4>更新{draft.title}</h4>
      <label>选择新图片（最大1MB）<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async event => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (file.size > 1024 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
          setMessage("请选择不超过1MB的PNG、JPEG或WebP图片"); return;
        }
        const image = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(Error("图片读取失败，请重试"));
          reader.readAsDataURL(file);
        }).catch(error => { setMessage(error.message); return null; });
        if (image) setDraft(current => current?.id === draft.id ? { ...current, image, link: "" } : current);
      }} /></label>
      <img src={draft.image} width={160} height={160} alt="待保存二维码预览" />
      <label>跳转链接<input type="url" value={draft.link} maxLength={2000} disabled={busy} onChange={event => setDraft({ ...draft, link: event.target.value })} placeholder="https://…（可留空）" /></label>
      <button type="button" className="ic-button" disabled={busy} onClick={save}>{busy ? "保存中…" : "保存联系入口"}</button>
      <button type="button" className="ic-button light" disabled={busy} onClick={() => setDraft(null)}>取消</button>
    </div>}
    <p role="status">{message}</p>
  </section>;
}
