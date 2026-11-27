"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from "lucide-react";
import {
  CLUB_STORY_RAIL,
  StoryRailCard,
  clampRailIndex,
} from "./editorial-interactions";

export default function EditorialStoryRail({
  onNavigate,
  onSetFilter,
}: {
  onNavigate: (view: string) => void;
  onSetFilter: (filter: string) => void;
}) {
  const router = useRouter();
  const railRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [drawerCard, setDrawerCard] = useState<StoryRailCard | null>(null);

  useEffect(() => {
    if (!drawerCard) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerCard(null);
      if (event.key === "ArrowRight") {
        const idx = CLUB_STORY_RAIL.findIndex((c) => c.id === drawerCard.id);
        const next = clampRailIndex(idx + 1, CLUB_STORY_RAIL.length);
        setDrawerCard(CLUB_STORY_RAIL[next]);
        setActiveIndex(next);
      }
      if (event.key === "ArrowLeft") {
        const idx = CLUB_STORY_RAIL.findIndex((c) => c.id === drawerCard.id);
        const prev = clampRailIndex(idx - 1, CLUB_STORY_RAIL.length);
        setDrawerCard(CLUB_STORY_RAIL[prev]);
        setActiveIndex(prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerCard]);

  const scrollToIndex = (targetIdx: number) => {
    const nextIdx = clampRailIndex(targetIdx, CLUB_STORY_RAIL.length);
    setActiveIndex(nextIdx);
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.children[nextIdx] as HTMLElement | undefined;
    if (card) {
      rail.scrollTo({
        left: card.offsetLeft,
        behavior: "smooth",
      });
    }
  };

  const handleAction = (card: StoryRailCard) => {
    setDrawerCard(null);
    if (card.actionTarget === "surveys") {
      router.push("/surveys");
      return;
    }
    if (card.actionTarget === "events-archive") {
      onSetFilter("archive");
      onNavigate("events");
      return;
    }
    if (card.actionTarget === "events-competition") {
      onSetFilter("competition");
      onNavigate("events");
      return;
    }
    onNavigate(card.actionTarget);
  };

  const drawerIndex = drawerCard
    ? CLUB_STORY_RAIL.findIndex((c) => c.id === drawerCard.id)
    : -1;

  return (
    <section
      className="ed-band ed-rail-band"
      aria-labelledby="ed-rail-heading"
    >
      <div className="ed-rail-head">
        <div>
          <p className="ed-eyebrow">社团真实轨迹 · CLUB PLAYBOOK</p>
          <h2 id="ed-rail-heading">
            从第一次动手，
            <br />
            到站上真实的展示台。
          </h2>
        </div>

        <div className="ed-rail-controls">
          <span className="ed-rail-counter" aria-live="polite">
            {String(activeIndex + 1).padStart(2, "0")} /{" "}
            {String(CLUB_STORY_RAIL.length).padStart(2, "0")}
          </span>
          <div className="ed-rail-arrows">
            <button
              type="button"
              className="ed-rail-arrow-btn"
              aria-label="上一张社团故事卡片"
              disabled={activeIndex === 0}
              onClick={() => scrollToIndex(activeIndex - 1)}
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ed-rail-arrow-btn"
              aria-label="下一张社团故事卡片"
              disabled={activeIndex === CLUB_STORY_RAIL.length - 1}
              onClick={() => scrollToIndex(activeIndex + 1)}
            >
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Tactile Card Rail (Dorm Room Fund interaction pattern in Plan A style) */}
      <div
        ref={railRef}
        className="ed-rail-track"
        role="region"
        aria-label="社团实践与路径卡片浏览"
        onScroll={() => {
          const rail = railRef.current;
          if (!rail) return;
          const cardWidth = (rail.firstElementChild as HTMLElement | null)?.offsetWidth || 360;
          const idx = clampRailIndex(
            Math.round(rail.scrollLeft / (cardWidth + 18)),
            CLUB_STORY_RAIL.length,
          );
          setActiveIndex(idx);
        }}
      >
        {CLUB_STORY_RAIL.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            className={`ed-rail-card${activeIndex === idx ? " active" : ""}`}
            onClick={() => {
              setActiveIndex(idx);
              setDrawerCard(card);
            }}
          >
            <div className="ed-rail-card-top">
              <span className="ed-rail-card-index">{card.index}</span>
              <span className="ed-rail-card-cat">{card.category}</span>
              <span className="ed-rail-card-orb" aria-hidden="true">
                <ArrowRight size={14} />
              </span>
            </div>

            <div className="ed-rail-card-body">
              <h3>{card.title}</h3>
              <p className="ed-rail-card-hook">{card.hook}</p>
            </div>

            <div className="ed-rail-card-foot">
              <span>{card.meta}</span>
              <span className="ed-rail-card-read">展开阅读</span>
            </div>
          </button>
        ))}
      </div>

      {/* Slide-Over Editorial Dossier Drawer */}
      {drawerCard && (
        <div
          className="ed-drawer-backdrop"
          role="presentation"
          onClick={() => setDrawerCard(null)}
        >
          <aside
            className="ed-drawer-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ed-story-drawer-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ed-drawer-head">
              <div>
                <p className="ed-eyebrow">{drawerCard.eyebrow}</p>
                <h3 id="ed-story-drawer-title">{drawerCard.title}</h3>
              </div>
              <button
                type="button"
                className="ed-drawer-close"
                aria-label="关闭故事详情抽屉"
                onClick={() => setDrawerCard(null)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="ed-drawer-body">
              <p className="ed-drawer-lead">{drawerCard.hook}</p>
              {drawerCard.body.map((paragraph) => (
                <p key={paragraph} className="ed-drawer-paragraph">
                  {paragraph}
                </p>
              ))}

              <dl className="ed-drawer-facts">
                {drawerCard.keyFacts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="ed-drawer-foot ed-drawer-foot-split">
              <div className="ed-rail-arrows">
                <button
                  type="button"
                  className="ed-rail-arrow-btn"
                  aria-label="查看上一篇"
                  disabled={drawerIndex <= 0}
                  onClick={() => {
                    const prev = clampRailIndex(
                      drawerIndex - 1,
                      CLUB_STORY_RAIL.length,
                    );
                    setDrawerCard(CLUB_STORY_RAIL[prev]);
                    setActiveIndex(prev);
                  }}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="ed-rail-arrow-btn"
                  aria-label="查看下一篇"
                  disabled={drawerIndex >= CLUB_STORY_RAIL.length - 1}
                  onClick={() => {
                    const next = clampRailIndex(
                      drawerIndex + 1,
                      CLUB_STORY_RAIL.length,
                    );
                    setDrawerCard(CLUB_STORY_RAIL[next]);
                    setActiveIndex(next);
                  }}
                >
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                className="ed-btn-primary"
                onClick={() => handleAction(drawerCard)}
              >
                {drawerCard.actionLabel}
                <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
