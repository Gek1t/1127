"use client";
import { useEffect, useState } from "react";
import { splitKnowledgeFile, KnowledgeChunk } from "./recruitment-knowledge-file";
import { clubApi } from "./club-admin";

type ImportState = {
  document: { filename: string; version: number; imported_at: string | null };
  chunks: { id: string; title: string; content: string; published: number }[];
  activities: { id: string; title: string; event_at: string | null; location: string | null }[];
};
export default function RecruitmentFileAdmin({ reload }: { reload: () => Promise<void> }) {
  const [state, setState] = useState<ImportState | null>(null);
  const [file, setFile] = useState<{ filename: string; text: string; chunks: KnowledgeChunk[] } | null>(null);
  const [published, setPublished] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function refresh() { setState(await clubApi("admin/recruitment-import")); }
  useEffect(() => { refresh().catch(error => setMessage(error.message)); }, []);
  async function upload() {
    if (!file || !state) return;
    setBusy(true);
    setMessage("");
    try {
      await clubApi("admin/recruitment-import", "POST", {
        filename: file.filename, text: file.text, published, version: state.document.version,
      });
      await refresh();
      await reload();
      setFile(null);
      setMessage("文件已替换，后续对话将使用更新后的知识。");
    } catch (error) { setMessage(error instanceof Error ? error.message : "导入失败"); }
    finally { setBusy(false); }
  }
  return <section className="ic-panel ic-recruitment-contacts">
    <h3>上传 / 替换知识库文件</h3>
    <p>支持UTF-8的TXT、Markdown，或已切分的JSON条目。文本按标题、段落和句子切分；JSON可使用 <code>{'[{"title":"入会","content":"具体说明"}]'}</code> 这样的条目数组。</p>
    <p>替换会更新上一次文件导入的条目，手动维护的招新资料继续保留。</p>
    {state && <p>当前文件：{state.document.filename || "尚未导入"} · {state.chunks.length} 段{state.document.imported_at ? " · " + state.document.imported_at : ""}</p>}
    <label>选择知识库文件（最大180KB）<input type="file" accept=".txt,.md,.json,text/plain,text/markdown,application/json" disabled={busy} onChange={async event => {
      const selected = event.target.files?.[0];
      setFile(null);
      setMessage("");
      if (!selected) return;
      if (selected.size > 180000) { setMessage("文件最大180KB"); return; }
      setBusy(true);
      try {
        const text = await selected.text();
        setFile({ filename: selected.name, text, chunks: splitKnowledgeFile(selected.name, text) });
      } catch (error) { setMessage(error instanceof Error ? error.message : "文件无法读取"); }
      finally { setBusy(false); }
    }} /></label>
    {file && <div><p>{file.filename}，切分为 {file.chunks.length} 段，请检查后导入。</p>
      <details open><summary>切分预览</summary><div className="ic-file-preview">{file.chunks.map((chunk, index) => <article key={index}><h4>{chunk.title}</h4><p>{chunk.content}</p></article>)}</div></details>
      <label className="ic-bot-consent"><input type="checkbox" checked={published} disabled={busy} onChange={event => setPublished(event.target.checked)} />导入后发布给BOT使用</label>
      <button type="button" className="ic-button" disabled={busy || !state} onClick={upload}>{busy ? "导入中…" : state?.document.filename ? "替换知识库文件" : "导入知识库文件"}</button>
    </div>}
    <p role="status">{message}</p>
    <details><summary>查看当前文件知识片段</summary>{state?.chunks.map(chunk => <article key={chunk.id}><h4>{chunk.title} · {chunk.published ? "已发布" : "草稿"}</h4><p style={{ whiteSpace: "pre-wrap" }}>{chunk.content}</p></article>)}</details>
    <h3>自动同步的活动与通知</h3>
    <p>BOT每次提问时读取官网已发布的活动、竞赛、培训及回顾通知，包含正文、时间和地点。更新或撤下通知后，后续回答依据同步更新。</p>
    <button type="button" className="ic-button light" disabled={busy} onClick={() => refresh().catch(error => setMessage(error.message))}>刷新资料列表</button>
    {state?.activities.map(activity => <div className="ic-summary-row" key={activity.id}><strong>{activity.title}</strong><span>{[activity.event_at, activity.location].filter(Boolean).join(" · ")}</span></div>)}
    {state && !state.activities.length && <p>目前没有已发布的活动与通知。请在「通知发布」中发布后使用。</p>}
  </section>;
}
