"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  FileText,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { splitKnowledgeFile, KnowledgeChunk } from "./recruitment-knowledge-file";
import { clubApi } from "./club-admin";

type ImportState = {
  document: { filename: string; version: number; imported_at: string | null };
  chunks: { id: string; title: string; content: string; published: number }[];
  activities: {
    id: string;
    title: string;
    event_at: string | null;
    location: string | null;
  }[];
};

const MAX_FILE_BYTES = 180_000;

export default function RecruitmentFileAdmin({
  reload,
}: {
  reload: () => Promise<void>;
}) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [state, setState] = useState<ImportState | null>(null);
  const [file, setFile] = useState<{
    filename: string;
    text: string;
    chunks: KnowledgeChunk[];
  } | null>(null);
  const [published, setPublished] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showCurrentChunks, setShowCurrentChunks] = useState(false);
  const [showDraftChunks, setShowDraftChunks] = useState(true);
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"neutral" | "error">("neutral");

  async function refresh(manual = false) {
    if (manual) setRefreshing(true);
    try {
      const next = await clubApi("admin/recruitment-import");
      setState(next);
      if (manual) {
        setMessage("");
        setMessageTone("neutral");
      }
    } finally {
      if (manual) setRefreshing(false);
    }
  }

  useEffect(() => {
    refresh().catch((error) => {
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "加载知识库状态失败");
    });
  }, []);

  async function handleSelectedFile(selected: File | undefined) {
    setFile(null);
    setMessage("");
    setMessageTone("neutral");
    if (!selected) return;
    if (selected.size > MAX_FILE_BYTES) {
      setMessageTone("error");
      setMessage("文件体积超出限制，请选择不超过 180 KB 的 UTF-8 文件。");
      return;
    }
    setBusy(true);
    try {
      const text = await selected.text();
      setFile({
        filename: selected.name,
        text,
        chunks: splitKnowledgeFile(selected.name, text),
      });
      setShowDraftChunks(true);
    } catch (error) {
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "文件无法读取，请重试。");
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function upload() {
    if (!file || !state) return;
    setBusy(true);
    setMessage("");
    setMessageTone("neutral");
    try {
      await clubApi("admin/recruitment-import", "POST", {
        filename: file.filename,
        text: file.text,
        published,
        version: state.document.version,
      });
      await refresh();
      await reload();
      setFile(null);
      setMessage("知识库文件已更新，后续招新对话将使用最新内容。");
    } catch (error) {
      setMessageTone("error");
      setMessage(error instanceof Error ? error.message : "导入失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  }

  const currentFilename = state?.document.filename || "尚未导入";
  const currentChunkCount = state?.chunks.length ?? 0;
  const activities = state?.activities ?? [];

  return (
    <div className="ic-kb-grid">
      {/* Left panel: Knowledge file upload & chunk management */}
      <section className="ic-panel ic-kb-card">
        <div className="ic-kb-head">
          <div className="ic-kb-title-group">
            <h3>知识库文件导入</h3>
            <p className="ic-kb-meta">
              <span>当前文件：{currentFilename}</span>
              <span aria-hidden="true">·</span>
              <span className="ic-kb-num">{currentChunkCount} 段</span>
              {state?.document.imported_at ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="ic-kb-num">{state.document.imported_at}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        <p className="ic-kb-desc">
          支持 UTF-8 编码的 TXT、Markdown 或已切分的 JSON 条目数组（如{" "}
          <code>{`[{"title":"入会","content":"具体说明"}]`}</code>
          ）。替换文件时仅更新文件导入条目，手动维护的招新资料保持不变。
        </p>

        <label
          htmlFor={inputId}
          className={`ic-kb-dropzone${dragging ? " is-dragging" : ""}${busy ? " is-busy" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!busy) {
              void handleSelectedFile(event.dataTransfer.files?.[0]);
            }
          }}
        >
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            className="ic-kb-file-input"
            accept=".txt,.md,.json,text/plain,text/markdown,application/json"
            disabled={busy}
            onChange={(event) => {
              void handleSelectedFile(event.target.files?.[0]);
            }}
          />
          <span className="ic-kb-dropzone-icon" aria-hidden="true">
            <Upload size={18} strokeWidth={1.8} />
          </span>
          <span className="ic-kb-dropzone-copy">
            <strong>点击选择或拖拽知识库文件到此区域</strong>
            <small>支持 .txt · .md · .json · 最大 180 KB</small>
          </span>
        </label>

        {file ? (
          <div className="ic-kb-staged">
            <div className="ic-kb-staged-head">
              <div className="ic-kb-staged-file">
                <FileText size={16} aria-hidden="true" />
                <strong>{file.filename}</strong>
                <span className="ic-kb-num">已切分 {file.chunks.length} 段</span>
              </div>
              <button
                type="button"
                className="ic-kb-icon-btn"
                aria-label="取消已选文件"
                disabled={busy}
                onClick={() => setFile(null)}
              >
                <X size={15} />
              </button>
            </div>

            <button
              type="button"
              className="ic-kb-disclosure-btn is-compact"
              aria-expanded={showDraftChunks}
              onClick={() => setShowDraftChunks((open) => !open)}
            >
              <span>切分预览</span>
              <span className="ic-kb-disclosure-right">
                <span className="ic-kb-num">{file.chunks.length} 段</span>
                <ChevronDown
                  size={15}
                  className={showDraftChunks ? "is-open" : ""}
                />
              </span>
            </button>

            {showDraftChunks ? (
              <div className="ic-file-preview ic-kb-preview-list">
                {file.chunks.map((chunk, index) => (
                  <article key={index}>
                    <h4>{chunk.title}</h4>
                    <p>{chunk.content}</p>
                  </article>
                ))}
              </div>
            ) : null}

            <div className="ic-kb-staged-footer">
              <label className="ic-bot-consent ic-kb-consent">
                <input
                  type="checkbox"
                  checked={published}
                  disabled={busy}
                  onChange={(event) => setPublished(event.target.checked)}
                />
                <span>导入后立即发布给招新助手使用</span>
              </label>
              <button
                type="button"
                className="ic-button"
                disabled={busy || !state}
                onClick={() => void upload()}
              >
                {busy
                  ? "导入中…"
                  : state?.document.filename
                    ? "替换知识库文件"
                    : "导入知识库文件"}
              </button>
            </div>
          </div>
        ) : null}

        {message ? (
          <p
            role="status"
            className={`ic-kb-status${messageTone === "error" ? " is-error" : ""}`}
          >
            {message}
          </p>
        ) : null}

        <div className="ic-kb-divider-block">
          <button
            type="button"
            className="ic-kb-disclosure-btn"
            aria-expanded={showCurrentChunks}
            onClick={() => setShowCurrentChunks((open) => !open)}
          >
            <span>查看当前文件知识片段</span>
            <span className="ic-kb-disclosure-right">
              <span className="ic-kb-num">{currentChunkCount} 段</span>
              <ChevronDown
                size={15}
                className={showCurrentChunks ? "is-open" : ""}
              />
            </span>
          </button>

          {showCurrentChunks ? (
            currentChunkCount > 0 ? (
              <div className="ic-file-preview ic-kb-preview-list">
                {state?.chunks.map((chunk) => (
                  <article key={chunk.id}>
                    <h4>
                      {chunk.title}
                      <span>{chunk.published ? " · 已发布" : " · 草稿"}</span>
                    </h4>
                    <p>{chunk.content}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="ic-kb-empty-inline">
                当前尚未导入知识库文件片段，选择文件后可在此预览全部已入库段落。
              </p>
            )
          ) : null}
        </div>
      </section>

      {/* Right panel: Auto-synced events & notices */}
      <section className="ic-panel ic-kb-card">
        <div className="ic-kb-head">
          <div className="ic-kb-title-group">
            <h3>自动同步的活动与通知</h3>
            <p className="ic-kb-meta">
              <span>已同步</span>
              <span aria-hidden="true">·</span>
              <span className="ic-kb-num">{activities.length} 条</span>
            </p>
          </div>
          <button
            type="button"
            className="ic-button light ic-kb-refresh-btn"
            disabled={busy || refreshing}
            onClick={() =>
              void refresh(true).catch((error) => {
                setMessageTone("error");
                setMessage(
                  error instanceof Error ? error.message : "刷新资料列表失败"
                );
              })
            }
          >
            <RefreshCw
              size={14}
              className={refreshing ? "ic-kb-spin" : ""}
              aria-hidden="true"
            />
            <span>{refreshing ? "刷新中…" : "刷新列表"}</span>
          </button>
        </div>

        <p className="ic-kb-desc">
          招新助手每次回答时都会实时读取官网已发布的活动、竞赛、培训及回顾通知（包含正文、时间与地点）。在「通知发布」中更新或撤下后，回答依据同步生效。
        </p>

        {activities.length > 0 ? (
          <div className="ic-kb-activity-list">
            {activities.map((activity) => (
              <div className="ic-summary-row ic-kb-activity-row" key={activity.id}>
                <strong>{activity.title}</strong>
                <span>
                  {[activity.event_at, activity.location]
                    .filter(Boolean)
                    .join(" · ") || "官网已发布"}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="ic-kb-empty-state">
            <span className="ic-kb-empty-icon" aria-hidden="true">
              <CalendarDays size={18} strokeWidth={1.7} />
            </span>
            <strong>暂无已发布的活动与通知</strong>
            <p>请在上方「通知发布」中发布活动后，招新助手将自动读取并同步至此。</p>
          </div>
        )}
      </section>
    </div>
  );
}
