"use client";

import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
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
  PROJECT_STAGE_DESCRIPTIONS,
  PROJECT_STAGE_IDS,
  PROJECT_STAGE_LABELS,
  PROJECT_TRACK_IDS,
  PROJECT_TRACK_LABELS,
  PROJECT_TRACKS,
  computeTheaterMorphState,
  filterProjects,
  getTrackSpec,
  resolveTheaterSnapTarget,
  type ClubProjectItem,
  type ProjectRole,
  type ProjectStageId,
  type ProjectTrackId,
} from "./project-catalog";
import {
  buildWallTransitionKey,
  computeSlidingTabGeometry,
  getInauguralStepDelayMs,
  getProjectCardStaggerMs,
  getTrackArcDrawDelayMs,
  getTrackEntranceDelayMs,
  type SlidingTabGeometry,
} from "./projects-motion";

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

/** Delicate homepage-lineage orbital wireframe arcs for the 3 staggered track plates */
function TrackOrbitalArc({ trackId }: { trackId: ProjectTrackId }) {
  if (trackId === "hardware") {
    return (
      <svg
        className="ed-p3-card-arcs"
        viewBox="0 0 220 220"
        fill="none"
        aria-hidden="true"
      >
        <g className="ed-p3-arc-orbit-group">
          <circle
            className="ed-p3-arc-stroke"
            style={{ "--arc-idx": 0 } as CSSProperties}
            pathLength={1}
            cx="212"
            cy="212"
            r="186"
            stroke="#0F5BD6"
            strokeOpacity="0.22"
            strokeWidth="1.1"
          />
          <circle
            className="ed-p3-arc-stroke"
            style={{ "--arc-idx": 1 } as CSSProperties}
            pathLength={1}
            cx="212"
            cy="212"
            r="144"
            stroke="#0F5BD6"
            strokeOpacity="0.42"
            strokeWidth="1.2"
          />
          <circle
            className="ed-p3-arc-stroke"
            style={{ "--arc-idx": 2 } as CSSProperties}
            pathLength={1}
            cx="212"
            cy="212"
            r="102"
            stroke="#121417"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <circle
            className="ed-p3-arc-dashed"
            cx="212"
            cy="212"
            r="62"
            stroke="#0F5BD6"
            strokeOpacity="0.24"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          <circle
            className="ed-p3-arc-node"
            style={{ "--node-idx": 0 } as CSSProperties}
            cx="109"
            cy="111"
            r="3.4"
            fill="#FFFFFF"
            stroke="#0F5BD6"
            strokeWidth="1.6"
          />
          <circle
            className="ed-p3-arc-node"
            style={{ "--node-idx": 1 } as CSSProperties}
            cx="152"
            cy="129"
            r="2.6"
            fill="#0F5BD6"
          />
        </g>
      </svg>
    );
  }

  if (trackId === "ai-iot") {
    return (
      <svg
        className="ed-p3-card-arcs"
        viewBox="0 0 220 220"
        fill="none"
        aria-hidden="true"
      >
        <g className="ed-p3-arc-orbit-group">
          <ellipse
            className="ed-p3-arc-stroke"
            style={{ "--arc-idx": 0 } as CSSProperties}
            pathLength={1}
            cx="210"
            cy="210"
            rx="184"
            ry="136"
            transform="rotate(-14 210 210)"
            stroke="#121417"
            strokeOpacity="0.22"
            strokeWidth="1.1"
          />
          <circle
            className="ed-p3-arc-stroke"
            style={{ "--arc-idx": 1 } as CSSProperties}
            pathLength={1}
            cx="212"
            cy="212"
            r="148"
            stroke="#0F5BD6"
            strokeOpacity="0.38"
            strokeWidth="1.15"
          />
          <circle
            className="ed-p3-arc-stroke"
            style={{ "--arc-idx": 2 } as CSSProperties}
            pathLength={1}
            cx="212"
            cy="212"
            r="104"
            stroke="#121417"
            strokeOpacity="0.18"
            strokeWidth="1"
          />
          <line
            className="ed-p3-arc-stroke"
            style={{ "--arc-idx": 3 } as CSSProperties}
            pathLength={1}
            x1="78"
            y1="158"
            x2="212"
            y2="212"
            stroke="#0F5BD6"
            strokeOpacity="0.2"
            strokeWidth="1"
          />
          <polygon
            className="ed-p3-arc-node"
            style={{ "--node-idx": 0 } as CSSProperties}
            points="106,120 114,132 100,133"
            fill="#EBF2FC"
            stroke="#0F5BD6"
            strokeWidth="1.1"
          />
        </g>
      </svg>
    );
  }

  return (
    <svg
      className="ed-p3-card-arcs"
      viewBox="0 0 220 220"
      fill="none"
      aria-hidden="true"
    >
      <g className="ed-p3-arc-orbit-group">
        <circle
          className="ed-p3-arc-stroke"
          style={{ "--arc-idx": 0 } as CSSProperties}
          pathLength={1}
          cx="212"
          cy="212"
          r="184"
          stroke="#18A957"
          strokeOpacity="0.28"
          strokeWidth="1.1"
        />
        <circle
          className="ed-p3-arc-stroke"
          style={{ "--arc-idx": 1 } as CSSProperties}
          pathLength={1}
          cx="212"
          cy="212"
          r="142"
          stroke="#0F5BD6"
          strokeOpacity="0.34"
          strokeWidth="1.15"
        />
        <circle
          className="ed-p3-arc-dashed"
          cx="212"
          cy="212"
          r="100"
          stroke="#121417"
          strokeOpacity="0.14"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <circle
          className="ed-p3-arc-stroke"
          style={{ "--arc-idx": 2 } as CSSProperties}
          pathLength={1}
          cx="212"
          cy="212"
          r="58"
          stroke="#18A957"
          strokeOpacity="0.26"
          strokeWidth="1"
        />
        <circle
          className="ed-p3-arc-node"
          style={{ "--node-idx": 0 } as CSSProperties}
          cx="114"
          cy="112"
          r="3.4"
          fill="#FFFFFF"
          stroke="#18A957"
          strokeWidth="1.6"
        />
        <circle
          className="ed-p3-arc-node"
          style={{ "--node-idx": 1 } as CSSProperties}
          cx="156"
          cy="96"
          r="2.5"
          fill="#0F5BD6"
        />
      </g>
    </svg>
  );
}

export default function ProjectsExploration({
  me,
  admin,
  onNavigate,
  onAskBot,
  notify,
}: ProjectsExplorationProps) {
  // Active track dossier expanded below the staggered spread
  const [activeTrackId, setActiveTrackId] = useState<ProjectTrackId | null>(null);

  // Public project directory data
  const [projects, setProjects] = useState<ClubProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Directory filters
  const [selectedTrack, setSelectedTrack] = useState<"all" | ProjectTrackId>("all");
  const [wallStage, setWallStage] = useState<"all" | ProjectStageId>("all");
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
  const [theaterExpanded, setTheaterExpanded] = useState(false);
  const [darkChrome, setDarkChrome] = useState(false);
  const [stageIndicator, setStageIndicator] = useState<SlidingTabGeometry>({
    left: 0,
    width: 0,
    visible: false,
  });

  const pageRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const directorySectionRef = useRef<HTMLElement | null>(null);
  const dossierRef = useRef<HTMLDivElement | null>(null);
  const stageTabsRef = useRef<HTMLDivElement | null>(null);
  const stageTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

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
    if (!drawerOpen && !selectedProject && !activeTrackId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (drawerOpen) {
          setDrawerOpen(false);
        } else if (selectedProject) {
          setSelectedProject(null);
          setConfirmDeleteId(null);
        } else if (activeTrackId) {
          setActiveTrackId(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, selectedProject, activeTrackId]);

  useEffect(() => {
    if (drawerOpen && me.authenticated && me.profile) {
      const timer = window.setTimeout(() => {
        titleInputRef.current?.focus();
      }, 140);
      return () => window.clearTimeout(timer);
    }
  }, [drawerOpen, me.authenticated, me.profile]);

  useEffect(() => {
    let rafId = 0;
    let snapTimerId = 0;
    let snapRafId = 0;
    let isSnapping = false;

    const isMorphDisabled = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.innerWidth < 1080;

    const cancelSnap = () => {
      if (snapTimerId) {
        window.clearTimeout(snapTimerId);
        snapTimerId = 0;
      }
      if (snapRafId) {
        window.cancelAnimationFrame(snapRafId);
        snapRafId = 0;
      }
      isSnapping = false;
    };

    const applyMorph = () => {
      rafId = 0;
      const root = pageRef.current;
      if (!root) return;
      const disabled = isMorphDisabled();
      const morph = computeTheaterMorphState(window.scrollY, 0, 380, disabled);

      root.style.setProperty("--p3-progress", `${morph.progress}`);
      root.style.setProperty("--p3-top", `${morph.topPct}%`);
      root.style.setProperty("--p3-left", `${morph.leftPct}%`);
      root.style.setProperty("--p3-radius", `${morph.radiusPx}px`);
      root.style.setProperty("--p3-daylight-opacity", `${morph.daylightOpacity}`);
      root.style.setProperty("--p3-daylight-scale", `${morph.daylightScale}`);
      root.style.setProperty("--p3-daylight-y", `${morph.daylightShiftY}px`);
      root.style.setProperty("--p3-dock-opacity", `${morph.dockOpacity}`);
      root.style.setProperty("--p3-stage-opacity", `${morph.stageOpacity}`);
      root.style.setProperty("--p3-aura-opacity", `${morph.auraOpacity}`);
      setTheaterExpanded(morph.isExpanded);
      setDarkChrome(morph.isDarkChrome);
    };

    const runMomentumSnap = (targetY: number) => {
      const startY = window.scrollY;
      const delta = targetY - startY;
      if (Math.abs(delta) < 1) return;

      cancelSnap();
      isSnapping = true;
      const duration = Math.max(240, Math.min(440, Math.abs(delta) * 1.65));
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        // Smooth ease-out cubic momentum deceleration
        const eased = 1 - Math.pow(1 - t, 3);
        window.scrollTo(0, startY + delta * eased);
        applyMorph();

        if (t < 1 && isSnapping) {
          snapRafId = window.requestAnimationFrame(step);
        } else {
          snapRafId = 0;
          isSnapping = false;
        }
      };

      snapRafId = window.requestAnimationFrame(step);
    };

    const scheduleSnapCheck = () => {
      if (snapTimerId) window.clearTimeout(snapTimerId);
      snapTimerId = window.setTimeout(() => {
        snapTimerId = 0;
        const target = resolveTheaterSnapTarget(
          window.scrollY,
          0,
          380,
          isMorphDisabled(),
        );
        if (target !== null) {
          runMomentumSnap(target);
        }
      }, 150);
    };

    const scheduleMorph = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyMorph);
      }
      if (!isSnapping) {
        scheduleSnapCheck();
      }
    };

    const onUserInterrupt = () => {
      if (isSnapping) {
        cancelSnap();
      }
    };

    const onKeyInterrupt = (event: KeyboardEvent) => {
      if (
        isSnapping &&
        ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Space", "Home", "End"].includes(
          event.code,
        )
      ) {
        cancelSnap();
      }
    };

    applyMorph();
    window.addEventListener("scroll", scheduleMorph, { passive: true });
    window.addEventListener("resize", scheduleMorph, { passive: true });
    window.addEventListener("wheel", onUserInterrupt, { passive: true });
    window.addEventListener("touchstart", onUserInterrupt, { passive: true });
    window.addEventListener("keydown", onKeyInterrupt);
    return () => {
      cancelSnap();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleMorph);
      window.removeEventListener("resize", scheduleMorph);
      window.removeEventListener("wheel", onUserInterrupt);
      window.removeEventListener("touchstart", onUserInterrupt);
      window.removeEventListener("keydown", onKeyInterrupt);
    };
  }, []);

  useEffect(() => {
    if (darkChrome) {
      document.documentElement.dataset.edTheater = "dark";
    } else {
      delete document.documentElement.dataset.edTheater;
    }
    return () => {
      delete document.documentElement.dataset.edTheater;
    };
  }, [darkChrome]);

  useLayoutEffect(() => {
    const syncStageIndicator = () => {
      const container = stageTabsRef.current;
      const activeTab = stageTabRefs.current[wallStage];
      if (!container || !activeTab) {
        setStageIndicator({ left: 0, width: 0, visible: false });
        return;
      }
      const next = computeSlidingTabGeometry(
        { left: activeTab.offsetLeft, width: activeTab.offsetWidth },
        { left: 0, width: container.clientWidth },
      );
      setStageIndicator((prev) =>
        prev.left === next.left &&
        prev.width === next.width &&
        prev.visible === next.visible
          ? prev
          : next,
      );
    };

    syncStageIndicator();
    const container = stageTabsRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(syncStageIndicator);
    ro.observe(container);
    return () => ro.disconnect();
  }, [wallStage, theaterExpanded]);

  const filteredProjects = useMemo(
    () =>
      filterProjects(projects, {
        track: selectedTrack,
        stage: wallStage,
        role: wallRole,
        scope: wallScope,
        query: searchQuery,
      }),
    [projects, selectedTrack, wallStage, wallRole, wallScope, searchQuery],
  );

  const wallTransitionKey = useMemo(
    () =>
      buildWallTransitionKey({
        track: selectedTrack,
        stage: wallStage,
        role: wallRole,
        scope: wallScope,
        query: searchQuery,
      }),
    [selectedTrack, wallStage, wallRole, wallScope, searchQuery],
  );

  const hasActiveFilters =
    selectedTrack !== "all" ||
    wallStage !== "all" ||
    wallRole !== "all" ||
    wallScope !== "all" ||
    searchQuery.trim() !== "";

  const activeTrackSpec = activeTrackId ? getTrackSpec(activeTrackId) : null;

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

  const toggleTrackCard = (trackId: ProjectTrackId) => {
    setActiveTrackId((prev) => (prev === trackId ? null : trackId));
  };

  const scrollToExpandedTheater = () => {
    setActiveTrackId(null);
    if (window.innerWidth >= 1080) {
      window.scrollTo({ top: 380, behavior: "smooth" });
    } else {
      directorySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollToDaylightTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const focusTrackInDirectory = (trackId: ProjectTrackId) => {
    setSelectedTrack(trackId);
    scrollToExpandedTheater();
  };

  const handleHeroSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    scrollToExpandedTheater();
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
    setWallStage("all");
    setWallRole("all");
    setWallScope("all");
    setSearchQuery("");
  };

  return (
    <div
      ref={pageRef}
      className={`ed-proj-page ed-p3-page${theaterExpanded ? " is-theater-expanded" : ""}`}
    >
      {/* STICKY DIAGONAL MORPH RUNWAY · Bottom-right Obsidian block sweeps up-left into Main Interface on scroll */}
      <div className="ed-p3-morph-runway">
        <div className="ed-p3-sticky-viewport">
          {/* LAYER 1 · Daylight Scene (Hero + Slash Search + Left 3 Clean Staggered Orbital Plates) */}
          <div className="ed-p3-daylight-act">
            <section className="ed-p3-hero" aria-labelledby="ed-p3-hero-heading">
              <h1 id="ed-p3-hero-heading" className="ed-p3-kinetic-title">
                <span className="ed-p3-title-row">
                  <span className="ed-p3-line-mask">
                    <span className="ed-p3-line-inner ed-p3-line-1">把想法</span>
                  </span>
                  <span className="ed-p3-line-mask ed-p3-line-mask-prism">
                    <span className="ed-p3-line-inner ed-p3-line-2">
                      <span className="ed-p3-prism-frame">从 0 到 1</span>
                    </span>
                  </span>
                  <span className="ed-p3-line-mask">
                    <span className="ed-p3-line-inner ed-p3-line-3">做成</span>
                  </span>
                </span>

                <span className="ed-p3-title-row ed-p3-title-row-second">
                  <span className="ed-p3-line-mask">
                    <span className="ed-p3-line-inner ed-p3-line-4">能跑起来的真实原型</span>
                  </span>
                  <span className="ed-p3-inline-actions">
                    <button
                      type="button"
                      className="ed-p3-hero-cta"
                      onClick={() => openCreateDrawer()}
                    >
                      <span>发起项目立项</span>
                      <ArrowUpRight size={17} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="ed-p3-hero-ask"
                      onClick={() =>
                        onAskBot("我对物联网社的项目实践很感兴趣，想了解零基础怎么参与或发起一个项目小队。")
                      }
                    >
                      <span>问招新助手</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </span>
                </span>
              </h1>

              <form
                className="ed-p3-command-bar"
                role="search"
                aria-label="检索公开项目"
                onSubmit={handleHeroSearchSubmit}
              >
                <span className="ed-p3-command-slash" aria-hidden="true">
                  /
                </span>
                <label htmlFor="ed-p3-search-input" className="ed-sr-only">
                  搜索公开项目、技术栈、方向或发起人
                </label>
                <input
                  id="ed-p3-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索公开项目、技术栈、招募角色或发起人…"
                />
                {searchQuery.trim() !== "" && (
                  <button
                    type="button"
                    className="ed-p3-command-clear"
                    aria-label="清空搜索关键词"
                    onClick={() => setSearchQuery("")}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
                <button type="submit" className="ed-p3-command-go">
                  <span>前往展墙</span>
                  <ArrowDown size={14} aria-hidden="true" />
                </button>
              </form>
            </section>

            {/* Left Staggered Orbital-Arc Gallery Plates (Clean 1:1 Gallery Silhouette) */}
            <section className="ed-p3-tracks-section" aria-labelledby="ed-p3-tracks-heading">
              <h2 id="ed-p3-tracks-heading" className="ed-sr-only">
                三个实践方向
              </h2>

              <div className="ed-p3-stagger-grid">
                {PROJECT_TRACKS.map((track, idx) => {
                  const isActive = activeTrackId === track.id;
                  const trackCount = projects.filter((p) => p.track === track.id).length;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      data-track={track.id}
                      aria-expanded={isActive}
                      aria-controls="ed-p3-track-dossier"
                      className={`ed-p3-stagger-card${isActive ? " is-active" : ""}`}
                      style={
                        {
                          "--p3-card-delay": `${getTrackEntranceDelayMs(idx)}ms`,
                          "--p3-arc-delay": `${getTrackArcDrawDelayMs(idx)}ms`,
                        } as CSSProperties
                      }
                      onClick={() => toggleTrackCard(track.id)}
                    >
                      <span className="ed-p3-card-top-bar" aria-hidden="true" />
                      <TrackOrbitalArc trackId={track.id} />

                      <div className="ed-p3-card-content">
                        <div className="ed-p3-card-head">
                          <span className="ed-p3-card-index ed-proj-num">{track.index}</span>
                          <h3>{track.name}</h3>
                        </div>
                      </div>

                      <div className="ed-p3-card-foot">
                        <span className="ed-p3-card-action">
                          <span>查看详情</span>
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </span>
                        {!loading && trackCount > 0 ? (
                          <span className="ed-p3-card-count ed-proj-num">
                            {String(trackCount).padStart(2, "0")} 项
                          </span>
                        ) : (
                          <span className="ed-p3-card-corner-arrow" aria-hidden="true">
                            ↘
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Optical Prism Outer Glow hugging the bottom-right Obsidian corner edge */}
          <div className="ed-p3-obsidian-aura" aria-hidden="true" />

          {/* LAYER 2 · Diagonal-Morphing Deep Obsidian Theater (Bottom-Right Corner -> Full Main Interface) */}
          <section
            id="project-wall"
            ref={directorySectionRef}
            className={`ed-p3-theater-wrap${theaterExpanded ? " is-expanded" : ""}`}
            aria-labelledby="studio-dir-title"
          >
            <div
              className="ed-p3-theater-shell"
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
                e.currentTarget.style.setProperty("--spot-x", `${x.toFixed(1)}%`);
                e.currentTarget.style.setProperty("--spot-y", `${y.toFixed(1)}%`);
              }}
            >
              <div className="ed-p3-theater-prism-halo" aria-hidden="true" />
              <div className="ed-p3-theater-spotlight" aria-hidden="true" />

              {/* Bottom-Right Docked Preview (Scroll = 0, matches reference 1:1; yields up-left on scroll) */}
              <div
                className="ed-p3-dock-preview"
                aria-hidden={theaterExpanded}
              >
                <div className="ed-p3-dock-head">
                  <button
                    type="button"
                    className="ed-p3-dock-title-btn"
                    tabIndex={theaterExpanded ? -1 : 0}
                    onClick={scrollToExpandedTheater}
                  >
                    <span>公开项目展墙</span>
                  </button>
                </div>

                <div className="ed-p3-dock-stage-strip">
                  <button
                    type="button"
                    className={`ed-p3-dock-stage-item${wallStage === "all" ? " is-active" : ""}`}
                    tabIndex={theaterExpanded ? -1 : 0}
                    onClick={() => {
                      setWallStage("all");
                      scrollToExpandedTheater();
                    }}
                  >
                    全部
                  </button>
                  {PROJECT_STAGE_IDS.map((stageId) => (
                    <span key={stageId} className="ed-p3-dock-stage-group">
                      <span className="ed-p3-dock-stage-dot" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        className={`ed-p3-dock-stage-item${wallStage === stageId ? " is-active" : ""}`}
                        tabIndex={theaterExpanded ? -1 : 0}
                        onClick={() => {
                          setWallStage(stageId);
                          scrollToExpandedTheater();
                        }}
                      >
                        {PROJECT_STAGE_LABELS[stageId]}
                      </button>
                    </span>
                  ))}
                </div>

                <div className="ed-p3-dock-launch-row">
                  <span className="ed-p3-dock-no ed-proj-num">
                    {projects.length > 0
                      ? `No. ${String(projects.length).padStart(3, "0")}`
                      : "No. 001"}
                  </span>
                  <span className="ed-p3-dock-prism-line" aria-hidden="true" />
                  <button
                    type="button"
                    className="ed-p3-dock-white-cta"
                    tabIndex={theaterExpanded ? -1 : 0}
                    onClick={() => openCreateDrawer()}
                  >
                    <span>{projects.length > 0 ? "发起立项" : "提交首个立项"}</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Full-Screen Obsidian Main Interface (Reveals as Obsidian sweeps to Top-Left) */}
              <div className="ed-p3-theater-inner">
                <div className="ed-p3-theater-head">
                  <div className="ed-p3-theater-title-block">
                    <div className="ed-p3-theater-title-row">
                      <h2 id="studio-dir-title">
                        {selectedTrack === "all"
                          ? "公开项目展墙"
                          : `${PROJECT_TRACK_LABELS[selectedTrack]} · 公开项目`}
                      </h2>
                      {!loading && projects.length > 0 && (
                        <span className="ed-p3-theater-count ed-proj-num">
                          {String(filteredProjects.length).padStart(2, "0")} 项
                        </span>
                      )}
                    </div>
                    <p className="ed-p3-theater-lead">
                      仅记录社团成员真实发起的公开立项；卡片只展示昵称与专业年级，不暴露个人学号或微信号。
                    </p>
                  </div>

                  <div className="ed-p3-theater-head-actions">
                    <button
                      type="button"
                      className="ed-p3-dark-toggle ed-p3-back-top-btn"
                      onClick={scrollToDaylightTop}
                    >
                      <ArrowUp size={14} aria-hidden="true" />
                      <span>返回方向总览</span>
                    </button>
                    {me.authenticated && (
                      <button
                        type="button"
                        className={`ed-p3-dark-toggle${wallScope === "mine" ? " is-active" : ""}`}
                        onClick={() => setWallScope(wallScope === "mine" ? "all" : "mine")}
                      >
                        只看我发起的
                      </button>
                    )}
                    {projects.length > 0 && (
                      <button
                        type="button"
                        className="ed-p3-theater-white-cta"
                        onClick={() => openCreateDrawer()}
                      >
                        <span>发起项目立项</span>
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

            {/* Translucent Stage Tabs + Secondary Track / Role Filters */}
            <div className="ed-p3-theater-controls">
              <div
                ref={stageTabsRef}
                className={`ed-p3-stage-tabs${stageIndicator.visible ? " has-indicator" : ""}`}
                role="tablist"
                aria-label="按项目阶段筛选"
              >
                <span
                  className="ed-p3-stage-indicator"
                  aria-hidden="true"
                  style={{
                    transform: `translate3d(${stageIndicator.left}px, 0, 0)`,
                    width: `${stageIndicator.width}px`,
                    opacity: stageIndicator.visible ? 1 : 0,
                  }}
                />
                <button
                  ref={(el) => {
                    stageTabRefs.current.all = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={wallStage === "all"}
                  className={`ed-p3-stage-tab${wallStage === "all" ? " is-active" : ""}`}
                  onClick={() => setWallStage("all")}
                >
                  全部
                </button>
                {PROJECT_STAGE_IDS.map((stageId) => (
                  <button
                    key={stageId}
                    ref={(el) => {
                      stageTabRefs.current[stageId] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={wallStage === stageId}
                    className={`ed-p3-stage-tab${wallStage === stageId ? " is-active" : ""}`}
                    onClick={() => setWallStage(wallStage === stageId ? "all" : stageId)}
                  >
                    {PROJECT_STAGE_LABELS[stageId]}
                  </button>
                ))}
              </div>

              <div className="ed-p3-secondary-filters">
                <label className="ed-p3-dark-select-wrap">
                  <span className="ed-sr-only">按项目方向筛选</span>
                  <select
                    className="ed-p3-dark-select"
                    value={selectedTrack}
                    onChange={(e) =>
                      setSelectedTrack(e.target.value as "all" | ProjectTrackId)
                    }
                    aria-label="按项目方向筛选"
                  >
                    <option value="all">全部方向</option>
                    {PROJECT_TRACKS.map((track) => (
                      <option key={track.id} value={track.id}>
                        {track.index} {track.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ed-p3-dark-select-wrap">
                  <span className="ed-sr-only">按招募角色筛选</span>
                  <select
                    className="ed-p3-dark-select"
                    value={wallRole}
                    onChange={(e) => setWallRole(e.target.value as "all" | ProjectRole)}
                    aria-label="按招募角色筛选"
                  >
                    <option value="all">全部招募角色</option>
                    {PROJECT_ROLES.filter((r) => r !== "暂不招募").map((role) => (
                      <option key={role} value={role}>
                        招募：{role}
                      </option>
                    ))}
                  </select>
                </label>

                {hasActiveFilters && (
                  <button
                    type="button"
                    className="ed-p3-dark-reset"
                    onClick={resetFilters}
                  >
                    重置筛选
                  </button>
                )}
              </div>
            </div>

            {loadError && (
              <div className="ed-p3-dark-error" role="alert">
                <p>{loadError}</p>
                <button
                  type="button"
                  className="ed-p3-dark-toggle"
                  onClick={loadProjects}
                >
                  重试
                </button>
              </div>
            )}

            {/* Wall Content: Loading / Populated List / Inaugural No. 001 / Filtered Empty */}
            {loading ? (
              <div className="ed-p3-project-grid" aria-busy="true">
                {[0, 1].map((idx) => (
                  <div key={idx} className="ed-p3-project-card is-skeleton">
                    <div className="ed-p3-skel-bar short" />
                    <div className="ed-p3-skel-bar title" />
                    <div className="ed-p3-skel-bar body" />
                  </div>
                ))}
              </div>
            ) : filteredProjects.length > 0 ? (
              <div key={wallTransitionKey} className="ed-p3-project-grid">
                {filteredProjects.map((item, idx) => {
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
                      className="ed-p3-project-card"
                      style={
                        {
                          "--p3-card-delay": `${getProjectCardStaggerMs(idx)}ms`,
                        } as CSSProperties
                      }
                      onClick={() => {
                        setSelectedProject(item);
                        setConfirmDeleteId(null);
                      }}
                    >
                      <div className="ed-p3-project-card-top">
                        <span className="ed-p3-project-meta">
                          <span>{PROJECT_TRACK_LABELS[item.track]}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`ed-p3-stage-label is-${item.stage}`}>
                            {PROJECT_STAGE_LABELS[item.stage]}
                          </span>
                          {!item.isPublic && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>私密</span>
                            </>
                          )}
                        </span>
                        <span className="ed-p3-project-date ed-proj-num">
                          {formatProjectDate(item.updatedAt)}
                        </span>
                      </div>

                      <div className="ed-p3-project-title-row">
                        <h3>{item.title}</h3>
                        <ArrowUpRight
                          size={18}
                          className="ed-p3-project-arrow"
                          aria-hidden="true"
                        />
                      </div>

                      <p className="ed-p3-project-summary">{item.summary}</p>

                      <div className="ed-p3-project-foot">
                        <span className="ed-p3-project-author">
                          {authorMeta}
                          {item.techStack ? ` · ${item.techStack}` : ""}
                        </span>
                        {item.lookingFor.length > 0 && (
                          <span className="ed-p3-project-roles">
                            招募：{item.lookingFor.slice(0, 3).join(" / ")}
                            {item.lookingFor.length > 3 ? ` +${item.lookingFor.length - 3}` : ""}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : projects.length === 0 ? (
              /* Signature Inaugural No. 001 Luminous Optical Prism Launch Stage */
              <div className="ed-p3-inaugural">
                <div className="ed-p3-inaugural-bar">
                  <span className="ed-p3-inaugural-no ed-proj-num">No. 001</span>
                  <div className="ed-p3-prism-track" aria-hidden="true">
                    <span className="ed-p3-prism-track-fill" />
                  </div>
                  <button
                    type="button"
                    className="ed-p3-theater-white-cta"
                    onClick={() => openCreateDrawer()}
                  >
                    <span>提交首个立项</span>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </button>
                </div>

                <div className="ed-p3-inaugural-copy">
                  <h3>虚位以待，留给第一个真实立项。</h3>
                  <p>
                    构想阶段即可发起招募搭档，随时可编辑或撤回。所有项目均由成员自主推进，社团协助对接队友与展示舞台。
                  </p>
                </div>

                <div className="ed-p3-inaugural-steps">
                  {PROJECT_STAGE_DESCRIPTIONS.map((step, idx) => (
                    <div
                      key={step.id}
                      className="ed-p3-inaugural-step"
                      style={
                        {
                          "--p3-step-delay": `${getInauguralStepDelayMs(idx)}ms`,
                        } as CSSProperties
                      }
                    >
                      <span className="ed-p3-step-num ed-proj-num">{step.index}</span>
                      <strong>{step.label}</strong>
                      <span>{step.note}</span>
                    </div>
                  ))}
                </div>

                <div className="ed-p3-inaugural-foot">
                  <button
                    type="button"
                    className="ed-p3-dark-link"
                    onClick={() =>
                      onAskBot("我对物联网社的项目实践很感兴趣，想了解怎么发起或加入一个项目小队。")
                    }
                  >
                    <span>不确定从哪里开始？先问招新助手</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div key={`empty-${wallTransitionKey}`} className="ed-p3-dark-empty">
                <h3>当前筛选条件下暂无公开项目</h3>
                <p>可以切换阶段、方向或招募角色条件，或者直接发起一个新的立项。</p>
                <div className="ed-p3-dark-empty-actions">
                  <button
                    type="button"
                    className="ed-p3-dark-toggle"
                    onClick={resetFilters}
                  >
                    重置全部筛选
                  </button>
                  <button
                    type="button"
                    className="ed-p3-theater-white-cta"
                    onClick={() => openCreateDrawer()}
                  >
                    <span>发起项目立项</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Track Dossier Editorial Modal (opens cleanly over the scene without shifting layout) */}
      {activeTrackSpec && (
        <div
          className="ed-proj-backdrop"
          role="presentation"
          onClick={() => setActiveTrackId(null)}
        >
          <div
            id="ed-p3-track-dossier"
            ref={dossierRef}
            className="ed-p3-dossier-panel ed-p3-dossier-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ed-p3-dossier-heading"
            data-track={activeTrackSpec.id}
            onClick={(e) => e.stopPropagation()}
          >
            <span className="ed-p3-dossier-accent-bar" aria-hidden="true" />
            <div className="ed-p3-dossier-top">
              <div className="ed-p3-dossier-copy">
                <p className="ed-p3-dossier-kicker">
                  <span className="ed-proj-num">{activeTrackSpec.index}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeTrackSpec.name}</span>
                </p>
                <h3 id="ed-p3-dossier-heading">{activeTrackSpec.headline}</h3>
                <p className="ed-p3-dossier-summary">{activeTrackSpec.summary}</p>
              </div>
              <button
                type="button"
                className="ed-proj-icon-close"
                aria-label="关闭方向详情"
                onClick={() => setActiveTrackId(null)}
              >
                <X size={17} />
              </button>
            </div>

            <dl className="ed-p3-dossier-specs">
              <div>
                <dt>常用工具</dt>
                <dd>{activeTrackSpec.stack}</dd>
              </div>
              <div>
                <dt>协作角色</dt>
                <dd>{activeTrackSpec.recommendedRoles}</dd>
              </div>
              <div>
                <dt>典型产出</dt>
                <dd>{activeTrackSpec.deliverable}</dd>
              </div>
            </dl>

            <div className="ed-p3-dossier-actions">
              <button
                type="button"
                className="ed-proj-btn-primary"
                onClick={() => {
                  setActiveTrackId(null);
                  openCreateDrawer(activeTrackSpec.id);
                }}
              >
                <span>按此方向发起立项</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ed-proj-btn-outline"
                onClick={() => focusTrackInDirectory(activeTrackSpec.id)}
              >
                <span>筛选此方向公开项目</span>
                <ArrowDown size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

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
                <span className="ed-proj-row-code">
                  {PROJECT_TRACK_LABELS[selectedProject.track]}
                </span>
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
