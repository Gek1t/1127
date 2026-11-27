import catalog from "./competition-catalog.json";
const normal = (s: string) => s.toLowerCase().replace(/[\s·・“”"'（）()—–-]/g, "");
// Called only after the existing member/admin authorization filter.
export function competitionMetadata(notice: any) {
  const title = normal(notice.title || "");
  const row = catalog.find(c => c.id === notice.id) || catalog.find(c => c.aliases.some(a => title.includes(normal(a))));
  if (row) return { sortDate: row.sortDate, dateLabel: row.dateLabel, difficulty: row.difficulty, difficultyReason: row.difficultyReason };
  if (/美赛|MCM|ICM/i.test(notice.title || "")) return { sortDate: "2027-01-29", dateLabel: "2027-01-29 06:00—02-02 09:00 · 美赛（北京时间）", difficulty: "4", difficultyReason: "限时完成开放问题的建模、编程、验证与英文论文，需三人协作；为社团参考评估，非官方评级。官方规则：https://www.contest.comap.com/undergraduate/contests/mcm/instructions.html" };
  return null;
}
