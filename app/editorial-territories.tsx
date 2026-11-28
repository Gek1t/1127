"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { CLUB_TERRITORIES, clampChapterIndex } from "./editorial-acts";

export interface EditorialProjectTrack {
  tag: string;
  title: string;
  name: string;
  text: string;
  tools: string[];
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}

export default function EditorialTerritories({
  projects,
  onNavigate,
  onOpenProject,
  onSetFilter,
}: {
  projects: EditorialProjectTrack[];
  onNavigate: (view: string) => void;
  onOpenProject: (project: EditorialProjectTrack) => void;
  onSetFilter: (filter: string) => void;
}) {
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);
  const plateRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const nodes = plateRefs.current.filter(
      (el): el is HTMLElement => el !== null,
    );
    if (nodes.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const idxAttr = visible[0].target.getAttribute("data-chapter-index");
          const parsed = idxAttr ? Number(idxAttr) : 0;
          if (!Number.isNaN(parsed)) {
            setActiveIndex(clampChapterIndex(parsed, CLUB_TERRITORIES.length));
          }
        }
      },
      {
        rootMargin: "-22% 0px -42% 0px",
        threshold: [0.2, 0.45, 0.7],
      },
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const jumpToPlate = (index: number) => {
    const safeIdx = clampChapterIndex(index, CLUB_TERRITORIES.length);
    setActiveIndex(safeIdx);
    const target = plateRefs.current[safeIdx];
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handlePrimaryAction = (target: "projects" | "events" | "surveys") => {
    if (target === "surveys") {
      router.push("/surveys");
      return;
    }
    if (target === "events") {
      onSetFilter("all");
    }
    onNavigate(target);
  };

  const handleSecondaryArchive = (filter: "archive" | "competition") => {
    onSetFilter(filter);
    onNavigate("events");
  };

  return (
    <section
      className="ed-band ed-territories-band"
      aria-labelledby="ed-territories-heading"
    >
      <div className="ed-territories-grid">
        {/* Left Sticky Chapter Rail */}
        <aside
          className="ed-territories-sticky"
          aria-label="社团实践章节导览"
          data-ed-reveal="up"
        >
          <p className="ed-eyebrow">社团真实领地 · CLUB TERRITORIES</p>
          <h2 id="ed-territories-heading">
            在这里，
            <br />
            我们具体怎么玩？
          </h2>
          <p className="ed-territories-intro">
            不堆砌口号，社团日常只围绕三件真正发生的事展开：做原型、打比赛、一起定下一次工作坊主题。
          </p>

          <nav className="ed-chapter-rail" aria-label="切换实践章节">
            {CLUB_TERRITORIES.map((chapter, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  className={`ed-chapter-tab${isActive ? " active" : ""}`}
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => jumpToPlate(idx)}
                >
                  <span className="ed-chapter-num">{chapter.index}</span>
                  <span className="ed-chapter-label">{chapter.shortTitle}</span>
                  <ArrowRight
                    size={14}
                    className="ed-chapter-arrow"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>

          <div className="ed-chapter-progress-meta" aria-hidden="true">
            <span>当前章节</span>
            <strong>
              0{activeIndex + 1} / 0{CLUB_TERRITORIES.length}
            </strong>
          </div>
        </aside>

        {/* Right Tall Editorial Plates */}
        <div className="ed-territories-plates">
          {CLUB_TERRITORIES.map((chapter, idx) => {
            const isActive = idx === activeIndex;
            return (
              <article
                key={chapter.id}
                id={`ed-territory-${chapter.id}`}
                data-chapter-index={idx}
                data-ed-reveal="up"
                ref={(el) => {
                  plateRefs.current[idx] = el;
                }}
                className={`ed-territory-plate${isActive ? " active" : ""}`}
              >
                {/* Architectural Optical Blueprint Header (CSS Geometry, Zero Stock Photos) */}
                <div
                  className={`ed-plate-visual ed-plate-visual-${chapter.id}`}
                  aria-hidden="true"
                >
                  <div className="ed-plate-visual-meta">
                    <span className="ed-plate-index-giant">{chapter.index}</span>
                    <div className="ed-plate-visual-caption">
                      <strong>{chapter.diagramTag}</strong>
                      <span>{chapter.diagramMeta}</span>
                    </div>
                  </div>
                  <div className="ed-plate-schematic">
                    {chapter.id === "lab" && (
                      <div className="ed-schematic-orbit">
                        <span className="ed-ring ed-ring-outer" />
                        <span className="ed-ring ed-ring-mid">
                          <span className="ed-ring-satellite" />
                        </span>
                        <span className="ed-ring ed-ring-core" />
                        <span className="ed-axis ed-axis-x" />
                        <span className="ed-axis ed-axis-y" />
                      </div>
                    )}
                    {chapter.id === "arena" && (
                      <div className="ed-schematic-timeline">
                        <span className="ed-tl-bar ed-tl-bar-1" />
                        <span className="ed-tl-bar ed-tl-bar-2" />
                        <span className="ed-tl-bar ed-tl-bar-3" />
                        <span className="ed-tl-bar ed-tl-bar-4" />
                      </div>
                    )}
                    {chapter.id === "community" && (
                      <div className="ed-schematic-grid">
                        <span className="ed-sg-cell active" />
                        <span className="ed-sg-cell" />
                        <span className="ed-sg-cell active" />
                        <span className="ed-sg-cell" />
                        <span className="ed-sg-cell active" />
                        <span className="ed-sg-cell" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Editorial Body */}
                <div className="ed-plate-body">
                  <div className="ed-plate-head">
                    <h3>{chapter.title}</h3>
                    <p className="ed-plate-subtitle">{chapter.subtitle}</p>
                  </div>

                  <p className="ed-plate-summary">{chapter.summary}</p>

                  {/* Real Project Tracks embedded ONLY in Plate 01 (Zero Duplication!) */}
                  {chapter.id === "lab" && projects.length > 0 && (
                    <div className="ed-plate-tracks" aria-label="实验室主要探索方向">
                      {projects.map((p, pIdx) => (
                        <button
                          key={p.name}
                          type="button"
                          className="ed-plate-track-row"
                          onClick={() => onOpenProject(p)}
                        >
                          <span className="ed-dim-num">0{pIdx + 1}</span>
                          <span className="ed-plate-track-copy">
                            <strong>{p.name}</strong>
                            <small>{p.tools.join(" · ")}</small>
                          </span>
                          <ArrowUpRight
                            size={15}
                            className="ed-row-arrow"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Crisp Hairline Fact List */}
                  <dl className="ed-plate-facts">
                    {chapter.highlights.map((item) => (
                      <div key={item.label}>
                        <dt>{item.label}</dt>
                        <dd>{item.detail}</dd>
                      </div>
                    ))}
                  </dl>

                  {/* Single Primary Action + Optional Secondary Link */}
                  <div className="ed-plate-actions">
                    <button
                      type="button"
                      className="ed-btn-primary"
                      onClick={() => handlePrimaryAction(chapter.primaryTarget)}
                    >
                      {chapter.primaryActionLabel}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </button>

                    {chapter.secondaryActionLabel && chapter.secondaryFilter && (
                      <button
                        type="button"
                        className="ed-link-arrow"
                        onClick={() =>
                          handleSecondaryArchive(chapter.secondaryFilter!)
                        }
                      >
                        {chapter.secondaryActionLabel}
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
