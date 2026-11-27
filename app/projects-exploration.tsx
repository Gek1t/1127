"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  LockKeyhole,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { clubApi } from "./club-admin";
import {
  PROJECT_ROLES,
  PROJECT_STAGE_IDS,
  PROJECT_STAGE_LABELS,
  PROJECT_TRACK_IDS,
  PROJECT_TRACK_LABELS,
  PROJECT_TRACKS,
  filterProjects,
  getTrackSpec,
  type ClubProjectItem,
  type ProjectRole,
  type ProjectStageId,
  type ProjectTrackId,
} from "./project-catalog";

interface ProjectsExplorationProps {
  me: {
    authenticated?: boolean;
    profile?: { nickname?: string; major?: string; grade?: string } | null;
    memberId?: string;
  };
  admin: boolean;
  onNavigate: (view: string) => void;
  onAskBot: (question: string) => void;
  notify: (message: string) => void;
}

interface DrawerFormState {
  title: string;
  track: ProjectTrackId;
  stage: ProjectStageId;
  lookingFor: ProjectRole[];
  techStack: string;
  summary: string;
  isPublic: boolean;
}

const emptyForm = (track: ProjectTrackId = "autonomous"): DrawerFormState => ({
  title: "",
  track,
  stage: "recruiting",
  lookingFor: ["硬件与嵌入式"],
  techStack: "",
  summary: "",
  isPublic: true,
});

function formatProjectDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "近期";
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

export default function ProjectsExploration({
  me,
  admin,
  onNavigate,
  onAskBot,
  notify,
}: ProjectsExplorationProps) {
  // Single unified track selection drives both the Direction Canvas and Project Directory
  const [selectedTrack, setSelectedTrack] = useState<"all" | ProjectTrackId>("all");
  const [projects, setProjects] = useState<ClubProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Directory filters
  const [wallRole, setWallRole] = useState<"all" | ProjectRole>("all");
  const [wallScope, setWallScope] = useState<"all" | "mine">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Lightbox detail state
  const [selectedProject, setSelectedProject] = useState<ClubProjectItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Slide-over drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<DrawerFormState>(() => emptyForm("autonomous"));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const loadProjects = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await clubApi("projects/public");
      const list = Array.isArray(data?.projects) ? (data.projects as ClubProjectItem[]) : [];
      setProjects(list);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "加载项目失败，请稍后重试。");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    clubApi("projects/public")
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.projects) ? (data.projects as ClubProjectItem[]) : [];
        setProjects(list);
        setLoadError("");
      })
      .catch((e) => {
        if (!active) return;
        setLoadError(e instanceof Error ? e.message : "加载项目失败，请稍后重试。");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [me.authenticated, admin]);

  useEffect(() => {
    if (!drawerOpen && !selectedProject) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (drawerOpen) {
          setDrawerOpen(false);
        } else if (selectedProject) {
          setSelectedProject(null);
          setConfirmDeleteId(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, selectedProject]);

  useEffect(() => {
    if (drawerOpen && me.authenticated && me.profile) {
      const timer = window.setTimeout(() => {
        titleInputRef.current?.focus();
      }, 140);
      return () => window.clearTimeout(timer);
    }
  }, [drawerOpen, me.authenticated, me.profile]);

  const focusedTrackSpec = selectedTrack === "all" ? null : getTrackSpec(selectedTrack);

  const filteredProjects = useMemo(
    () =>
      filterProjects(projects, {
        track: selectedTrack,
        role: wallRole,
        scope: wallScope,
        query: searchQuery,
      }),
    [projects, selectedTrack, wallRole, wallScope, searchQuery],
  );

  const hasActiveFilters =
    selectedTrack !== "all" ||
    wallRole !== "all" ||
    wallScope !== "all" ||
    searchQuery.trim() !== "";

  const openCreateDrawer = (presetTrack?: ProjectTrackId) => {
    setEditingId(null);
    const resolvedTrack =
      presetTrack ?? (selectedTrack === "all" ? "autonomous" : selectedTrack);
    setForm(emptyForm(resolvedTrack));
    setFormError("");
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: ClubProjectItem) => {
    setSelectedProject(null);
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setForm({
      title: item.title,
      track: item.track,
      stage: item.stage,
      lookingFor: item.lookingFor.length ? item.lookingFor : ["暂不招募"],
      techStack: item.techStack,
      summary: item.summary,
      isPublic: item.isPublic,
    });
    setFormError("");
    setDrawerOpen(true);
  };

  const toggleRole = (role: ProjectRole) => {
    setForm((prev) => {
      if (role === "暂不招募") {
        return {
          ...prev,
          lookingFor: prev.lookingFor.includes("暂不招募") ? [] : ["暂不招募"],
        };
      }
      const withoutNone = prev.lookingFor.filter((r) => r !== "暂不招募");
      const next = withoutNone.includes(role)
        ? withoutNone.filter((r) => r !== role)
        : [...withoutNone, role];
      return { ...prev, lookingFor: next };
    });
  };

  const handleSubmitProject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      const payload = {
        title: form.title.trim(),
        track: form.track,
        stage: form.stage,
        lookingFor: form.lookingFor,
        techStack: form.techStack.trim(),
        summary: form.summary.trim(),
        isPublic: form.isPublic,
      };
      if (editingId) {
        await clubApi(`projects/${encodeURIComponent(editingId)}`, "PUT", payload);
        notify("项目已更新");
      } else {
        await clubApi("projects", "POST", payload);
        notify("项目已发布");
      }
      setDrawerOpen(false);
      setEditingId(null);
      await loadProjects();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "提交失败，请检查内容。");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    setDeleting(true);
    try {
      await clubApi(`projects/${encodeURIComponent(id)}`, "DELETE");
      setSelectedProject(null);
      setConfirmDeleteId(null);
      notify("已删除项目");
      await loadProjects();
    } catch (e) {
      notify(e instanceof Error ? e.message : "删除失败");
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSelectedTrack("all");
    setWallRole("all");
    setWallScope("all");
    setSearchQuery("");
  };

  return (
    <div className="ed-proj-page">
      <div className="ed-studio-shell">
        {/* LEFT · Sticky Architectural Spine (Title + Unified Direction Filter + Single Primary Action) */}
        <aside className="ed-studio-spine" aria-label="项目方向与立项控制栏">
          <div className="ed-studio-head">
            <h1>项目探索</h1>
            <p>
              学生自主项目制。围绕嵌入式硬件、边缘 AI 与跨专业创意，把方案做成能运行的原型。
            </p>
          </div>

          <nav className="ed-studio-spine-nav" aria-label="按实验方向浏览">
            <button
              type="button"
              className={`ed-studio-spine-item${selectedTrack === "all" ? " is-active" : ""}`}
              aria-current={selectedTrack === "all" ? "true" : undefined}
              onClick={() => setSelectedTrack("all")}
            >
              <span className="ed-studio-spine-idx ed-proj-num">00</span>
              <span className="ed-studio-spine-name">全部方向</span>
              {!loading && projects.length > 0 && (
                <span className="ed-studio-spine-count ed-proj-num">
                  {String(projects.length).padStart(2, "0")}
                </span>
              )}
            </button>

            {PROJECT_TRACKS.map((track) => {
              const active = selectedTrack === track.id;
              const count = projects.filter((p) => p.track === track.id).length;
              return (
                <button
                  key={track.id}
                  type="button"
                  className={`ed-studio-spine-item${active ? " is-active" : ""}`}
                  aria-current={active ? "true" : undefined}
                  onClick={() => setSelectedTrack(active ? "all" : track.id)}
                >
                  <span className="ed-studio-spine-idx ed-proj-num">{track.index}</span>
                  <span className="ed-studio-spine-name">{track.name}</span>
                  {!loading && count > 0 && (
                    <span className="ed-studio-spine-count ed-proj-num">
                      {String(count).padStart(2, "0")}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="ed-studio-spine-foot">
            <button
              type="button"
              className="ed-studio-launch-btn"
              onClick={() => openCreateDrawer()}
            >
              <span>发起项目立项</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ed-studio-bot-link"
              onClick={() =>
                onAskBot(
                  focusedTrackSpec
                    ? `我想了解物联网社「${focusedTrackSpec.name}」方向，零基础一般如何参与？`
                    : "我对物联网社的项目实践很感兴趣，想了解目前可以怎么参与或加入小队。",
                )
              }
            >
              <span>不确定从哪入手？问招新助手</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* RIGHT · Living Studio Canvas (Dynamic Direction Dossier + Immediate Public Project Wall) */}
        <div className="ed-studio-stage">
          {/* Zone A · Morphing Direction Triptych / Focused Monograph */}
          <section className="ed-studio-dossier" aria-label="社团实验方向">
            {focusedTrackSpec ? (
              <article className="ed-studio-monograph" key={focusedTrackSpec.id}>
                <div className="ed-studio-mono-top">
                  <span className="ed-studio-mono-tag">
                    <span className="ed-proj-num">{focusedTrackSpec.index}</span>
                    <span>{focusedTrackSpec.name}</span>
                  </span>
                  <button
                    type="button"
                    className="ed-studio-back-btn"
                    onClick={() => setSelectedTrack("all")}
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>全部方向</span>
                  </button>
                </div>

                <h2>{focusedTrackSpec.headline}</h2>
                <p className="ed-studio-mono-desc">{focusedTrackSpec.summary}</p>

                <dl className="ed-studio-mono-specs">
                  <div>
                    <dt>常用工具</dt>
                    <dd>{focusedTrackSpec.stack}</dd>
                  </div>
                  <div>
                    <dt>协作角色</dt>
                    <dd>{focusedTrackSpec.recommendedRoles}</dd>
                  </div>
                  <div>
                    <dt>典型产出</dt>
                    <dd>{focusedTrackSpec.deliverable}</dd>
                  </div>
                </dl>
              </article>
            ) : (
              <div className="ed-studio-triptych">
                {PROJECT_TRACKS.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    className="ed-studio-plate"
                    onClick={() => setSelectedTrack(track.id)}
                  >
                    <div className="ed-studio-plate-top">
                      <span className="ed-studio-plate-num ed-proj-num">{track.index}</span>
                      <ArrowUpRight
                        size={15}
                        className="ed-studio-plate-arrow"
                        aria-hidden="true"
                      />
                    </div>
                    <h2>{track.name}</h2>
                    <p>{track.shortFocus}</p>
                    <span className="ed-studio-plate-foot">{track.deliverable}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Zone B · Live Public Project Directory (Immediately visible, zero extra scrolling) */}
          <section
            id="project-wall"
            className="ed-studio-directory"
            aria-labelledby="studio-dir-title"
          >
            <div className="ed-studio-dir-head">
              <div className="ed-studio-dir-title-wrap">
                <h2 id="studio-dir-title">
                  {focusedTrackSpec ? `${focusedTrackSpec.name} · 公开项目` : "公开项目"}
                </h2>
                {!loading && projects.length > 0 && (
                  <span className="ed-studio-dir-count ed-proj-num">
                    {String(filteredProjects.length).padStart(2, "0")}
                  </span>
                )}
              </div>

              {projects.length > 0 && (
                <div className="ed-studio-dir-tools">
                  {me.authenticated && (
                    <button
                      type="button"
                      className={`ed-proj-mine-toggle${wallScope === "mine" ? " is-active" : ""}`}
                      onClick={() => setWallScope(wallScope === "mine" ? "all" : "mine")}
                    >
                      只看我的
                    </button>
                  )}
                  <label className="ed-proj-search">
                    <span className="ed-proj-search-slash" aria-hidden="true">
                      /
                    </span>
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="搜索项目或技术栈"
                      aria-label="搜索公开项目"
                    />
                  </label>
                </div>
              )}
            </div>

            {projects.length > 0 && (
              <div className="ed-studio-role-strip" role="group" aria-label="按招募角色筛选">
                <button
                  type="button"
                  className={wallRole === "all" ? "is-active" : ""}
                  onClick={() => setWallRole("all")}
                >
                  全部角色
                </button>
                {PROJECT_ROLES.filter((r) => r !== "暂不招募").map((role) => (
                  <button
                    key={role}
                    type="button"
                    className={wallRole === role ? "is-active" : ""}
                    onClick={() => setWallRole(wallRole === role ? "all" : role)}
                  >
                    {role}
                  </button>
                ))}
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="ed-proj-reset-link"
                    onClick={resetFilters}
                  >
                    重置
                  </button>
                )}
              </div>
            )}

            {loadError && (
              <div className="ed-proj-error-box" role="alert">
                <p>{loadError}</p>
                <button type="button" className="ed-proj-btn-outline" onClick={loadProjects}>
                  重试
                </button>
              </div>
            )}

            {loading ? (
              <div className="ed-proj-grid" aria-busy="true">
                {[0, 1].map((idx) => (
                  <div key={idx} className="ed-proj-card is-skeleton">
                    <div className="ed-proj-skel-line short" />
                    <div className="ed-proj-skel-line title" />
                    <div className="ed-proj-skel-line body" />
                  </div>
                ))}
              </div>
            ) : filteredProjects.length > 0 ? (
              <div className="ed-proj-grid">
                {filteredProjects.map((item) => {
                  const authorMeta = [
                    item.authorNickname,
                    item.authorGrade,
                    item.authorMajor,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="ed-proj-card"
                      onClick={() => {
                        setSelectedProject(item);
                        setConfirmDeleteId(null);
                      }}
                    >
                      <div className="ed-proj-card-top">
                        <div className="ed-proj-card-meta">
                          <span>{PROJECT_TRACK_LABELS[item.track]}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`ed-proj-stage-text is-${item.stage}`}>
                            {PROJECT_STAGE_LABELS[item.stage]}
                          </span>
                          {!item.isPublic && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>私密</span>
                            </>
                          )}
                        </div>
                        <span className="ed-proj-card-date ed-proj-num">
                          {formatProjectDate(item.updatedAt)}
                        </span>
                      </div>

                      <div className="ed-proj-card-head">
                        <h3>{item.title}</h3>
                        <ArrowUpRight
                          size={17}
                          className="ed-proj-card-arrow"
                          aria-hidden="true"
                        />
                      </div>

                      <p className="ed-proj-card-summary">{item.summary}</p>

                      <div className="ed-proj-card-footer">
                        <span className="ed-proj-card-author">{authorMeta}</span>
                        {item.lookingFor.length > 0 && (
                          <span className="ed-proj-card-roles">
                            {item.lookingFor.slice(0, 2).join(" / ")}
                            {item.lookingFor.length > 2 ? ` +${item.lookingFor.length - 2}` : ""}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : projects.length === 0 ? (
              /* Interactive Obsidian "No. 001" First-Entry Studio Plate */
              <button
                type="button"
                className="ed-studio-first-slot"
                onClick={() => openCreateDrawer()}
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                  const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
                  e.currentTarget.style.setProperty("--spot-x", `${x.toFixed(1)}%`);
                  e.currentTarget.style.setProperty("--spot-y", `${y.toFixed(1)}%`);
                }}
              >
                <span className="ed-studio-first-spotlight" aria-hidden="true" />
                <span className="ed-studio-first-top">
                  <span className="ed-studio-first-no ed-proj-num">No. 001</span>
                  <span className="ed-studio-first-stages">
                    构想招募 · 原型开发中 · 成果展示
                  </span>
                </span>
                <span className="ed-studio-first-body">
                  <strong>虚位以待，留给第一个真实立项。</strong>
                  <span>
                    这里只记录成员真实发起的课题与原型，仅公开昵称与专业，随时可编辑或撤回。
                  </span>
                </span>
                <span className="ed-studio-first-cta">
                  <span>成为第一个发起人</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </span>
              </button>
            ) : (
              <div className="ed-proj-empty">
                <h3>当前条件下暂无项目</h3>
                <button
                  type="button"
                  className="ed-proj-btn-outline"
                  onClick={resetFilters}
                >
                  查看全部项目
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Project Detail Lightbox Modal */}
      {selectedProject && (
        <div
          className="ed-proj-backdrop"
          role="presentation"
          onClick={() => {
            setSelectedProject(null);
            setConfirmDeleteId(null);
          }}
        >
          <div
            className="ed-proj-lightbox"
            role="dialog"
            aria-modal="true"
            aria-labelledby="proj-lightbox-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ed-proj-lightbox-top">
              <div className="ed-proj-card-meta">
                <span>{PROJECT_TRACK_LABELS[selectedProject.track]}</span>
                <span aria-hidden="true">·</span>
                <span className={`ed-proj-stage-text is-${selectedProject.stage}`}>
                  {PROJECT_STAGE_LABELS[selectedProject.stage]}
                </span>
                <span aria-hidden="true">·</span>
                <span className="ed-proj-num">
                  {formatProjectDate(selectedProject.updatedAt)}
                </span>
              </div>
              <button
                type="button"
                className="ed-proj-icon-close"
                aria-label="关闭项目详情"
                onClick={() => {
                  setSelectedProject(null);
                  setConfirmDeleteId(null);
                }}
              >
                <X size={18} />
              </button>
            </div>

            <h2 id="proj-lightbox-title" className="ed-proj-lightbox-title">
              {selectedProject.title}
            </h2>

            <p className="ed-proj-lightbox-summary">{selectedProject.summary}</p>

            <dl className="ed-proj-lightbox-specs">
              <div>
                <dt>发起人</dt>
                <dd>
                  {[
                    selectedProject.authorNickname,
                    selectedProject.authorGrade,
                    selectedProject.authorMajor,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </dd>
              </div>
              <div>
                <dt>招募角色</dt>
                <dd>
                  {selectedProject.lookingFor.length > 0
                    ? selectedProject.lookingFor.join(" / ")
                    : "暂不招募"}
                </dd>
              </div>
              <div>
                <dt>技术栈</dt>
                <dd>{selectedProject.techStack || "未限定"}</dd>
              </div>
            </dl>

            <p className="ed-proj-lightbox-footnote">
              仅公开昵称与专业年级；加入协作请联系招新助手对接负责人。
            </p>

            <div className="ed-proj-lightbox-actions">
              <div className="ed-proj-lightbox-primary-group">
                <button
                  type="button"
                  className="ed-proj-btn-primary"
                  onClick={() => {
                    const projectTitle = selectedProject.title;
                    setSelectedProject(null);
                    onAskBot(`我想了解并加入「${projectTitle}」项目组，请问如何对接负责人？`);
                  }}
                >
                  <span>联系加入项目</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </button>
                {!me.authenticated && (
                  <button
                    type="button"
                    className="ed-proj-btn-outline"
                    onClick={() => {
                      setSelectedProject(null);
                      onNavigate("login");
                    }}
                  >
                    成员登录
                  </button>
                )}
              </div>

              {selectedProject.canEdit && (
                <div className="ed-proj-lightbox-owner-ops">
                  <button
                    type="button"
                    className="ed-proj-btn-outline"
                    onClick={() => openEditDrawer(selectedProject)}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    <span>编辑</span>
                  </button>
                  {confirmDeleteId === selectedProject.id ? (
                    <button
                      type="button"
                      className="ed-proj-btn-danger"
                      disabled={deleting}
                      onClick={() => handleDeleteProject(selectedProject.id)}
                    >
                      {deleting ? "删除中…" : "确认删除"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ed-proj-btn-text-danger"
                      onClick={() => setConfirmDeleteId(selectedProject.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>删除</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Project Initiation / Edit Drawer */}
      <div
        className={`ed-proj-drawer-layer${drawerOpen ? " is-open" : ""}`}
        aria-hidden={!drawerOpen}
      >
        <div
          className="ed-proj-drawer-scrim"
          onClick={() => !submitting && setDrawerOpen(false)}
        />
        <aside
          className="ed-proj-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="proj-drawer-title"
        >
          <div className="ed-proj-drawer-head">
            <h2 id="proj-drawer-title">
              {editingId ? "编辑项目" : "发起项目"}
            </h2>
            <button
              type="button"
              className="ed-proj-icon-close"
              aria-label="关闭抽屉"
              onClick={() => !submitting && setDrawerOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div className="ed-proj-drawer-body">
            {!me.authenticated ? (
              <div className="ed-proj-drawer-gate">
                <LockKeyhole size={24} strokeWidth={1.6} aria-hidden="true" />
                <h3>需要成员身份</h3>
                <p>登录后可发布项目到公开项目墙并管理招募状态。</p>
                <div className="ed-proj-gate-actions">
                  <button
                    type="button"
                    className="ed-proj-btn-primary"
                    onClick={() => {
                      setDrawerOpen(false);
                      onNavigate("login");
                    }}
                  >
                    <span>成员登录</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="ed-proj-btn-outline"
                    onClick={() => {
                      setDrawerOpen(false);
                      onAskBot("我还没有成员账号，请问怎么入社并发起自己的项目？");
                    }}
                  >
                    招新咨询
                  </button>
                </div>
              </div>
            ) : !me.profile ? (
              <div className="ed-proj-drawer-gate">
                <LockKeyhole size={24} strokeWidth={1.6} aria-hidden="true" />
                <h3>先完善成员资料</h3>
                <p>登记公开昵称与专业年级后即可发布项目。</p>
                <button
                  type="button"
                  className="ed-proj-btn-primary"
                  onClick={() => {
                    setDrawerOpen(false);
                    onNavigate("join");
                  }}
                >
                  <span>完善资料</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <form className="ed-proj-form" onSubmit={handleSubmitProject}>
                <label className="ed-proj-field">
                  <span className="ed-proj-field-label">
                    项目名称 <b>*</b>
                  </span>
                  <input
                    ref={titleInputRef}
                    type="text"
                    required
                    maxLength={100}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="输入项目名称"
                  />
                </label>

                <fieldset className="ed-proj-fieldset">
                  <legend className="ed-proj-field-label">
                    方向 <b>*</b>
                  </legend>
                  <div className="ed-proj-choice-row">
                    {PROJECT_TRACK_IDS.map((trackId) => (
                      <button
                        key={trackId}
                        type="button"
                        className={`ed-proj-choice-btn${form.track === trackId ? " is-active" : ""}`}
                        onClick={() => setForm({ ...form, track: trackId })}
                      >
                        {PROJECT_TRACK_LABELS[trackId]}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="ed-proj-fieldset">
                  <legend className="ed-proj-field-label">
                    阶段 <b>*</b>
                  </legend>
                  <div className="ed-proj-choice-row">
                    {PROJECT_STAGE_IDS.map((stageId) => (
                      <button
                        key={stageId}
                        type="button"
                        className={`ed-proj-choice-btn${form.stage === stageId ? " is-active" : ""}`}
                        onClick={() => setForm({ ...form, stage: stageId })}
                      >
                        {PROJECT_STAGE_LABELS[stageId]}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="ed-proj-fieldset">
                  <legend className="ed-proj-field-label">招募角色</legend>
                  <div className="ed-proj-choice-grid">
                    {PROJECT_ROLES.map((role) => {
                      const active = form.lookingFor.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          className={`ed-proj-choice-btn${active ? " is-active" : ""}`}
                          onClick={() => toggleRole(role)}
                        >
                          <span>{role}</span>
                          {active && <Check size={13} aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <label className="ed-proj-field">
                  <span className="ed-proj-field-label">技术栈</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.techStack}
                    onChange={(e) => setForm({ ...form, techStack: e.target.value })}
                    placeholder="可选，如 ESP32 · Python · React"
                  />
                </label>

                <label className="ed-proj-field">
                  <span className="ed-proj-field-label">
                    项目简介 <b>*</b>
                  </span>
                  <textarea
                    rows={4}
                    required
                    maxLength={1500}
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                    placeholder="简述问题背景、当前进展与预期原型"
                  />
                  <small className="ed-proj-field-hint ed-proj-num">
                    {form.summary.length} / 1500
                  </small>
                </label>

                <label className="ed-proj-checkbox">
                  <input
                    type="checkbox"
                    checked={form.isPublic}
                    onChange={(e) => setForm({ ...form, isPublic: e.target.checked })}
                  />
                  <span>公开展示到项目墙</span>
                </label>

                {formError && (
                  <p className="ed-proj-form-error" role="alert">
                    {formError}
                  </p>
                )}

                <div className="ed-proj-drawer-footer">
                  <button
                    type="button"
                    className="ed-proj-btn-outline"
                    disabled={submitting}
                    onClick={() => setDrawerOpen(false)}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="ed-proj-btn-primary"
                    disabled={submitting}
                  >
                    <span>
                      {submitting
                        ? "提交中…"
                        : editingId
                          ? "保存修改"
                          : "发布项目"}
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
