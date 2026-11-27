export function competitionInfo(notice: any): { sortDate: string | null; dateLabel: string; difficulty: string; difficultyReason: string } | null {
  return notice.kind === "competition" ? notice.competitionInfo ?? null : null;
}
export function competitionDateLabel(notice: any) {
  const info = competitionInfo(notice);
  if (info) return info.dateLabel;
  if (notice.event_at) return new Date(notice.event_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
  return "时间尚未确认";
}
export function sortCompetitionNotices(notices: any[], now = Date.now()) {
  const key = (n: any) => {
    const info = competitionInfo(n);
    const raw = info ? info.sortDate : n.event_at;
    if (!raw) return [2, Infinity];
    // Month-only estimates sort within that month; never display an invented day.
    const monthly = /^\d{4}-\d{2}$/.test(raw);
    const start = Date.parse(monthly ? raw + "-01T00:00:00+08:00" : /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + "T00:00:00+08:00" : raw);
    if (!Number.isFinite(start)) return [2, Infinity];
    const end = monthly ? Date.parse(raw + "-01T00:00:00+08:00") + 32 * 86400000 : start + 86400000;
    return [end < now ? 1 : 0, start];
  };
  return [...notices].sort((a, b) => {
    const ak = key(a), bk = key(b);
    return ak[0] - bk[0] || (ak[0] === 1 ? bk[1] - ak[1] : ak[1] - bk[1]) || a.title.localeCompare(b.title, "zh-CN");
  });
}
