"use client";
import { competitionCategories, competitionTags, competitionCategoryLabel } from "./competition-categories";
import "./competition-category-filter.css";
export function CompetitionTags({ notice }: { notice: any }) {
  return <span className="competition-tag-list">{competitionTags(notice).map(key => <span className="competition-subject-tag" key={key}>{competitionCategoryLabel(key)}</span>)}</span>;
}
export default function CompetitionCategoryFilter({ notices, selected, onChange }: { notices: any[]; selected: string; onChange: (key: string) => void }) {
  const counts = new Map<string, number>();
  for (const notice of notices) for (const tag of competitionTags(notice)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  const total = selected === "all" ? notices.length : counts.get(selected) ?? 0;
  return <div className="competition-category-filter">
    <div className="competition-filter-heading"><strong>按竞赛方向筛选</strong><span role="status" aria-live="polite">{total} 项竞赛</span></div>
    <div className="competition-filter-options" role="group" aria-label="竞赛类别">
      <button type="button" aria-pressed={selected === "all"} onClick={() => onChange("all")}>全部竞赛 <span>{notices.length}</span></button>
      {competitionCategories.filter(([key]) => counts.has(key) || selected === key).map(([key, label]) => <button type="button" key={key} aria-pressed={selected === key} onClick={() => onChange(key)}>{label}<span>{counts.get(key) ?? 0}</span></button>)}
    </div><p>跨领域竞赛可属于多个类别；筛选结果仍按时间排列。</p>
  </div>;
}
