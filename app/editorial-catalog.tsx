"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  ChevronDown,
  Clock,
  MapPin,
  Minus,
  Plus,
  X,
} from "lucide-react";
import {
  CLUB_PROGRAMS,
  CatalogFilters,
  CatalogLevel,
  CatalogStatus,
  CatalogTrack,
  ClubProgramItem,
  countActiveFilters,
  filterClubPrograms,
  toggleFilterValue,
  toggleSavedProgramId,
} from "./editorial-interactions";

const STORAGE_KEY = "iot-club-saved-programs-v1";

const STATUS_OPTIONS: { value: CatalogStatus; label: string }[] = [
  { value: "open", label: "开放加入" },
  { value: "teaming", label: "组队开放" },
  { value: "scheduled", label: "按期开放" },
];

const TRACK_OPTIONS: { value: CatalogTrack; label: string }[] = [
  { value: "hardware", label: "智能硬件" },
  { value: "ai", label: "AI 应用" },
  { value: "mcm", label: "美赛建模" },
  { value: "project", label: "自主立项" },
];

const LEVEL_OPTIONS: { value: CatalogLevel; label: string }[] = [
  { value: "beginner", label: "零基础友好" },
  { value: "open", label: "跨专业组队" },
  { value: "intermediate", label: "备赛进阶" },
];

const EMPTY_SAVED: string[] = [];
let cachedSavedRaw: string | null = null;
let cachedSavedList: string[] = EMPTY_SAVED;

function subscribeSaved(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("iot-saved-programs-change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("iot-saved-programs-change", listener);
  };
}

function getSavedSnapshot(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedSavedRaw) return cachedSavedList;
    cachedSavedRaw = raw;
    if (!raw) {
      cachedSavedList = EMPTY_SAVED;
      return cachedSavedList;
    }
    const parsed = JSON.parse(raw);
    cachedSavedList = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : EMPTY_SAVED;
    return cachedSavedList;
  } catch {
    return EMPTY_SAVED;
  }
}

function getSavedServerSnapshot(): string[] {
  return EMPTY_SAVED;
}

function writeSavedPrograms(next: string[]) {
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedSavedRaw = serialized;
    cachedSavedList = next;
    window.dispatchEvent(new Event("iot-saved-programs-change"));
  } catch {
    // ignore storage errors
  }
}

export default function EditorialCatalog({
  onNavigate,
  onAskBot,
}: {
  onNavigate: (view: string) => void;
  onAskBot: (question: string) => void;
}) {
  const router = useRouter();
  const [filters, setFilters] = useState<CatalogFilters>({
    tracks: [],
    levels: [],
    statuses: [],
  });
  const [openGroups, setOpenGroups] = useState({
    status: true,
    track: true,
    level: false,
  });
  const [expandedId, setExpandedId] = useState<string | null>(CLUB_PROGRAMS[0].id);
  const savedIds = useSyncExternalStore(
    subscribeSaved,
    getSavedSnapshot,
    getSavedServerSnapshot,
  );
  const [planOpen, setPlanOpen] = useState(false);

  useEffect(() => {
    if (!planOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPlanOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [planOpen]);

  const filteredPrograms = useMemo(
    () => filterClubPrograms(CLUB_PROGRAMS, filters),
    [filters],
  );

  const savedPrograms = useMemo(
    () => CLUB_PROGRAMS.filter((item) => savedIds.includes(item.id)),
    [savedIds],
  );

  const activeFilterCount = countActiveFilters(filters);

  const clearFilters = () =>
    setFilters({ tracks: [], levels: [], statuses: [] });

  const handleToggleSave = (id: string) => {
    writeSavedPrograms(toggleSavedProgramId(savedIds, id));
  };

  const handleProgramAction = (item: ClubProgramItem) => {
    if (item.actionTarget === "surveys") {
      router.push("/surveys");
      return;
    }
    onNavigate(item.actionTarget);
  };

  return (
    <section
      className="ed-band ed-catalog-band"
      aria-labelledby="ed-catalog-heading"
    >
      <div className="ed-band-head">
        <div>
          <p className="ed-eyebrow">社团参与目录 · PROGRAM CATALOG</p>
          <h2 id="ed-catalog-heading">按方向与节奏，挑选你想加入的小组</h2>
        </div>
        <span className="ed-catalog-count" role="status" aria-live="polite">
          显示 {filteredPrograms.length} / {CLUB_PROGRAMS.length} 项
        </span>
      </div>

      <div className="ed-catalog-layout">
        {/* Left Sticky Filter Rail (Stanford ASES interaction pattern in Plan A palette) */}
        <aside className="ed-catalog-sidebar" aria-label="目录筛选与个人清单">
          <button
            type="button"
            className="ed-plan-trigger"
            onClick={() => setPlanOpen(true)}
          >
            <span className="ed-plan-trigger-left">
              <Bookmark size={15} aria-hidden="true" />
              <span>查看我的参与清单</span>
            </span>
            <span className="ed-plan-count">{savedIds.length}</span>
          </button>

          <div className="ed-filter-box">
            <div className="ed-filter-box-head">
              <strong>筛选条件</strong>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="ed-filter-clear"
                  onClick={clearFilters}
                >
                  清除 ({activeFilterCount})
                </button>
              )}
            </div>

            {/* Filter Group: Status */}
            <div className="ed-filter-group">
              <button
                type="button"
                className="ed-filter-group-toggle"
                aria-expanded={openGroups.status}
                onClick={() =>
                  setOpenGroups((prev) => ({ ...prev, status: !prev.status }))
                }
              >
                <span>参与状态</span>
                {openGroups.status ? (
                  <Minus size={14} aria-hidden="true" />
                ) : (
                  <Plus size={14} aria-hidden="true" />
                )}
              </button>
              {openGroups.status && (
                <div className="ed-filter-checks">
                  {STATUS_OPTIONS.map((opt) => (
                    <label key={opt.value} className="ed-filter-check">
                      <input
                        type="checkbox"
                        checked={filters.statuses.includes(opt.value)}
                        onChange={() =>
                          setFilters((prev) => ({
                            ...prev,
                            statuses: toggleFilterValue(prev.statuses, opt.value),
                          }))
                        }
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Filter Group: Track */}
            <div className="ed-filter-group">
              <button
                type="button"
                className="ed-filter-group-toggle"
                aria-expanded={openGroups.track}
                onClick={() =>
                  setOpenGroups((prev) => ({ ...prev, track: !prev.track }))
                }
              >
                <span>探索方向</span>
                {openGroups.track ? (
                  <Minus size={14} aria-hidden="true" />
                ) : (
                  <Plus size={14} aria-hidden="true" />
                )}
              </button>
              {openGroups.track && (
                <div className="ed-filter-checks">
                  {TRACK_OPTIONS.map((opt) => (
                    <label key={opt.value} className="ed-filter-check">
                      <input
                        type="checkbox"
                        checked={filters.tracks.includes(opt.value)}
                        onChange={() =>
                          setFilters((prev) => ({
                            ...prev,
                            tracks: toggleFilterValue(prev.tracks, opt.value),
                          }))
                        }
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Filter Group: Level */}
            <div className="ed-filter-group">
              <button
                type="button"
                className="ed-filter-group-toggle"
                aria-expanded={openGroups.level}
                onClick={() =>
                  setOpenGroups((prev) => ({ ...prev, level: !prev.level }))
                }
              >
                <span>参与门槛</span>
                {openGroups.level ? (
                  <Minus size={14} aria-hidden="true" />
                ) : (
                  <Plus size={14} aria-hidden="true" />
                )}
              </button>
              {openGroups.level && (
                <div className="ed-filter-checks">
                  {LEVEL_OPTIONS.map((opt) => (
                    <label key={opt.value} className="ed-filter-check">
                      <input
                        type="checkbox"
                        checked={filters.levels.includes(opt.value)}
                        onChange={() =>
                          setFilters((prev) => ({
                            ...prev,
                            levels: toggleFilterValue(prev.levels, opt.value),
                          }))
                        }
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Architectural Course-Style Catalog List */}
        <div className="ed-catalog-list">
          {filteredPrograms.length === 0 ? (
            <div className="ed-catalog-empty">
              <p>当前筛选组合下暂无匹配项目。</p>
              <button
                type="button"
                className="ed-btn-subtle"
                onClick={clearFilters}
              >
                重置全部筛选
              </button>
            </div>
          ) : (
            filteredPrograms.map((item) => {
              const isOpen = expandedId === item.id;
              const isSaved = savedIds.includes(item.id);
              return (
                <article
                  key={item.id}
                  className={`ed-catalog-row${isOpen ? " open" : ""}`}
                >
                  <div className="ed-catalog-row-top">
                    <div className="ed-catalog-code-col">
                      <span className="ed-catalog-code">{item.code}</span>
                      <span className="ed-catalog-track-note">{item.trackLabel}</span>
                    </div>

                    <div className="ed-catalog-main-col">
                      <h3>{item.title}</h3>
                      <p className="ed-catalog-subtitle">{item.subtitle}</p>
                      <div className="ed-catalog-meta-list">
                        <span>
                          <CalendarDays size={14} aria-hidden="true" />
                          {item.schedule}
                        </span>
                        <span>
                          <Clock size={14} aria-hidden="true" />
                          {item.commitment}
                        </span>
                        <span>
                          <MapPin size={14} aria-hidden="true" />
                          {item.location}
                        </span>
                      </div>
                    </div>

                    <div className="ed-catalog-side-col">
                      <div className="ed-catalog-status-row">
                        <span className="ed-catalog-term">{item.term}</span>
                        <span
                          className={`ed-catalog-status ed-status-${item.status}`}
                        >
                          {item.statusLabel}
                        </span>
                      </div>
                      <span className="ed-catalog-level-note">
                        适合：{item.levelLabel}
                      </span>
                      <div className="ed-catalog-row-controls">
                        <button
                          type="button"
                          className={`ed-catalog-save-btn${isSaved ? " saved" : ""}`}
                          aria-pressed={isSaved}
                          aria-label={
                            isSaved
                              ? `从清单移除 ${item.title}`
                              : `收藏 ${item.title} 到参与清单`
                          }
                          onClick={() => handleToggleSave(item.id)}
                        >
                          {isSaved ? (
                            <>
                              <BookmarkCheck size={14} aria-hidden="true" />
                              <span>已加入清单</span>
                            </>
                          ) : (
                            <>
                              <Bookmark size={14} aria-hidden="true" />
                              <span>加入清单</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="ed-catalog-expand-btn"
                          aria-expanded={isOpen}
                          aria-controls={`ed-catalog-panel-${item.id}`}
                          onClick={() =>
                            setExpandedId(isOpen ? null : item.id)
                          }
                        >
                          <span>{isOpen ? "收起详情" : "展开详情"}</span>
                          <ChevronDown
                            size={15}
                            className={`ed-chevron${isOpen ? " rotated" : ""}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Smooth Grid Accordion Reveal */}
                  <div
                    id={`ed-catalog-panel-${item.id}`}
                    className={`ed-catalog-detail-wrap${isOpen ? " open" : ""}`}
                    hidden={!isOpen}
                  >
                    <div className="ed-catalog-detail-inner">
                      <p className="ed-catalog-summary">{item.summary}</p>
                      <ul className="ed-catalog-highlights">
                        {item.highlights.map((h) => (
                          <li key={h}>{h}</li>
                        ))}
                      </ul>
                      <div className="ed-catalog-detail-actions">
                        <button
                          type="button"
                          className="ed-btn-primary"
                          onClick={() => handleProgramAction(item)}
                        >
                          {item.actionLabel}
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="ed-link-arrow"
                          onClick={() => onAskBot(item.botFollowUp)}
                        >
                          问招新助手相关问题
                          <ArrowRight size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Slide-Over Personal Participation Plan Drawer */}
      {planOpen && (
        <div
          className="ed-drawer-backdrop"
          role="presentation"
          onClick={() => setPlanOpen(false)}
        >
          <aside
            className="ed-drawer-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ed-plan-drawer-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ed-drawer-head">
              <div>
                <p className="ed-eyebrow">MY IOT PLAN · 个人关注清单</p>
                <h3 id="ed-plan-drawer-title">
                  已收藏的社团方向 ({savedPrograms.length})
                </h3>
              </div>
              <button
                type="button"
                className="ed-drawer-close"
                aria-label="关闭我的参与清单"
                onClick={() => setPlanOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="ed-drawer-body">
              {savedPrograms.length === 0 ? (
                <div className="ed-drawer-empty">
                  <p>
                    你还没有把任何方向加入清单。点击目录卡片上的「加入清单」，即可把感兴趣的硬件组、AI
                    组或美赛节奏先存下来。
                  </p>
                </div>
              ) : (
                <ul className="ed-plan-list">
                  {savedPrograms.map((item) => (
                    <li key={item.id} className="ed-plan-item">
                      <div>
                        <span className="ed-catalog-code">{item.code}</span>
                        <h4>{item.title}</h4>
                        <p>{item.schedule}</p>
                      </div>
                      <div className="ed-plan-item-actions">
                        <button
                          type="button"
                          className="ed-micro-link"
                          onClick={() => {
                            setPlanOpen(false);
                            handleProgramAction(item);
                          }}
                        >
                          前往 <ArrowUpRight size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="ed-micro-link"
                          aria-label={`移除 ${item.title}`}
                          onClick={() => handleToggleSave(item.id)}
                        >
                          移除
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="ed-drawer-foot">
              <button
                type="button"
                className="ed-btn-primary"
                onClick={() => {
                  const summary = savedPrograms.length
                    ? `我对物联网社的「${savedPrograms.map((p) => p.title).join("、")}」感兴趣，应该怎么开始参与？`
                    : "想了解物联网社有哪些适合新手加入的项目组和活动？";
                  setPlanOpen(false);
                  onAskBot(summary);
                }}
              >
                带着清单去问招新助手
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
