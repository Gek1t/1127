"use client";
import { competitionCategories, competitionTags, competitionCategoryLabel } from "./competition-categories";
import "./competition-category-filter.css";

export function CompetitionTags({ notice }: { notice: { kind?: string; title?: string; competitionInfo?: { categories?: string[] } } }) {
  const tags = competitionTags(notice);
  if (!tags.length) return null;
  return (
    <span className="competition-tag-list">
      {tags.map((key, idx) => (
        <span className="competition-subject-tag" key={key}>
          {idx > 0 && <span className="competition-subject-sep" aria-hidden="true">·</span>}
          {competitionCategoryLabel(key)}
        </span>
      ))}
    </span>
  );
}

export default function CompetitionCategoryFilter({
  notices,
  selected,
  onChange,
}: {
  notices: { kind?: string; title?: string; competitionInfo?: { categories?: string[] } }[];
  selected: string;
  onChange: (key: string) => void;
}) {
  const counts = new Map<string, number>();
  for (const notice of notices) {
    for (const tag of competitionTags(notice)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  const total = selected === "all" ? notices.length : counts.get(selected) ?? 0;

  return (
    <div className="competition-category-filter">
      <div className="competition-filter-heading">
        <div>
          <strong>按竞赛方向筛选</strong>
          <span className="competition-filter-note">跨领域赛事可属于多个类别，筛选结果仍按时间排序</span>
        </div>
        <span className="competition-filter-total" role="status" aria-live="polite">
          {total} 项竞赛
        </span>
      </div>
      <div className="competition-filter-options" role="group" aria-label="竞赛类别">
        <button
          type="button"
          aria-pressed={selected === "all"}
          onClick={() => onChange("all")}
        >
          全部竞赛 <span>{notices.length}</span>
        </button>
        {competitionCategories
          .filter(([key]) => counts.has(key) || selected === key)
          .map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-pressed={selected === key}
              onClick={() => onChange(key)}
            >
              {label}
              <span>{counts.get(key) ?? 0}</span>
            </button>
          ))}
      </div>
    </div>
  );
}
