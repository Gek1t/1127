export type McmStageId = "dec-models" | "jan-modelic";

export interface McmSessionDate {
  iso: string;
  year: number;
  month: number; // 1-based (12 or 1)
  day: number;
  weekdayLabel: string;
  label: string;
  weekendLabel: string;
  stageId: McmStageId;
}

export interface McmStageInfo {
  id: McmStageId;
  tabLabel: string;
  monthTitle: string;
  shortTag: string;
  tone: "cobalt" | "obsidian";
  heading: string;
  summary: string;
  formatLabel: string;
  timeNote: string;
  sessionCount: number;
  hours: number;
  year: number;
  month: number;
}

export interface CalendarCell {
  key: string;
  day: number | null;
  session: McmSessionDate | null;
}

export interface McmPricingTier {
  id: "standard" | "preferential" | "team";
  label: string;
  price: string;
  unit: string;
  totalNote?: string;
  description: string;
  ctaLabel: string;
  featured: boolean;
}

export interface McmModelicPlan {
  id: "half-year" | "full-year";
  label: string;
  price: string;
  unit: string;
}

export interface McmFaqItem {
  num: string;
  id: string;
  question: string;
  answer: string;
  hasMatchCta?: boolean;
}

export const MCM_SESSIONS: readonly McmSessionDate[] = [
  {
    iso: "2026-12-12",
    year: 2026,
    month: 12,
    day: 12,
    weekdayLabel: "周六",
    label: "12 月 12 日",
    weekendLabel: "第 1 个周末 · 场次 01",
    stageId: "dec-models",
  },
  {
    iso: "2026-12-13",
    year: 2026,
    month: 12,
    day: 13,
    weekdayLabel: "周日",
    label: "12 月 13 日",
    weekendLabel: "第 1 个周末 · 场次 02",
    stageId: "dec-models",
  },
  {
    iso: "2026-12-26",
    year: 2026,
    month: 12,
    day: 26,
    weekdayLabel: "周六",
    label: "12 月 26 日",
    weekendLabel: "第 2 个周末 · 场次 03",
    stageId: "dec-models",
  },
  {
    iso: "2026-12-27",
    year: 2026,
    month: 12,
    day: 27,
    weekdayLabel: "周日",
    label: "12 月 27 日",
    weekendLabel: "第 2 个周末 · 场次 04",
    stageId: "dec-models",
  },
  {
    iso: "2027-01-09",
    year: 2027,
    month: 1,
    day: 9,
    weekdayLabel: "周六",
    label: "1 月 9 日",
    weekendLabel: "第 3 个周末 · 场次 05",
    stageId: "jan-modelic",
  },
  {
    iso: "2027-01-10",
    year: 2027,
    month: 1,
    day: 10,
    weekdayLabel: "周日",
    label: "1 月 10 日",
    weekendLabel: "第 3 个周末 · 场次 06",
    stageId: "jan-modelic",
  },
  {
    iso: "2027-01-23",
    year: 2027,
    month: 1,
    day: 23,
    weekdayLabel: "周六",
    label: "1 月 23 日",
    weekendLabel: "第 4 个周末 · 场次 07",
    stageId: "jan-modelic",
  },
  {
    iso: "2027-01-24",
    year: 2027,
    month: 1,
    day: 24,
    weekdayLabel: "周日",
    label: "1 月 24 日",
    weekendLabel: "第 4 个周末 · 场次 08",
    stageId: "jan-modelic",
  },
];

export const MCM_STAGES: readonly McmStageInfo[] = [
  {
    id: "dec-models",
    tabLabel: "12 月 · 模型串讲",
    monthTitle: "2026 年 12 月",
    shortTag: "模型串讲 · 4 场",
    tone: "cobalt",
    heading: "第一阶段：核心模型串讲",
    summary:
      "安排在 12 月 12–13 日与 12 月 26–27 日两个周末，共 4 场 10 小时，聚焦美赛高频数学模型与解题路径拆解。",
    formatLabel: "腾讯会议 · 线上直播",
    timeNote: "日期已定 · 扫码确认时段",
    sessionCount: 4,
    hours: 10,
    year: 2026,
    month: 12,
  },
  {
    id: "jan-modelic",
    tabLabel: "1 月 · Modelic 实训",
    monthTitle: "2027 年 1 月",
    shortTag: "Modelic 实训 · 4 场",
    tone: "obsidian",
    heading: "第二阶段：Modelic 实训",
    summary:
      "安排在 1 月 9–10 日与 1 月 23–24 日两个周末，共 4 场 10 小时，围绕 Modelic 工具上手、实战演练与后续备赛衔接。",
    formatLabel: "腾讯会议 · 线上直播",
    timeNote: "日期已定 · 扫码确认时段",
    sessionCount: 4,
    hours: 10,
    year: 2027,
    month: 1,
  },
];

export const MCM_TIERS: readonly McmPricingTier[] = [
  {
    id: "standard",
    label: "全价",
    price: "1,600",
    unit: "/人",
    description: "单人标准价，含两阶段直播与 3 个月 Modelic。",
    ctaLabel: "咨询全价",
    featured: false,
  },
  {
    id: "preferential",
    label: "特惠价",
    price: "1,200",
    unit: "/人",
    description: "符合特惠条件适用，具体条件扫码确认。",
    ctaLabel: "咨询特惠价",
    featured: false,
  },
  {
    id: "team",
    label: "整队报名价",
    price: "900",
    unit: "/人",
    totalNote: "三人合计 ¥2,700",
    description: "3 人整队报名，较全价整队共省 ¥2,100。",
    ctaLabel: "咨询整队报名",
    featured: true,
  },
];

export const MCM_MODELIC_PLANS: readonly McmModelicPlan[] = [
  { id: "half-year", label: "半年使用", price: "¥500", unit: "/ 半年" },
  { id: "full-year", label: "全年使用", price: "¥800", unit: "/ 年" },
];

export const MCM_FAQS: readonly McmFaqItem[] = [
  {
    num: "01",
    id: "faq-team",
    question: "还没有队友，可以先参加组队吗？",
    answer:
      "可以。进入美赛组队，按队伍现有人数选择“未组队”“2 人”或“3 人”，按页面提示完成匹配或登记。购买培训不作为组队条件。",
    hasMatchCta: true,
  },
  {
    num: "02",
    id: "faq-price",
    question: "900 元是整队总价吗？",
    answer:
      "不是。900 元为整队报名时的每人价格，三人都按此价格报名合计为 2,700 元。具体报名条件请扫码确认。",
  },
  {
    num: "03",
    id: "faq-rules",
    question: "课程提供比赛期间代做或获奖保证吗？",
    answer:
      "这里提供的是备赛培训与工具使用方案，不作获奖保证。比赛作品需要由参赛队伍按官方规则独立完成，工具使用也须符合当届要求。",
  },
  {
    num: "04",
    id: "faq-award",
    question: "可以咨询获奖后的奖励吗？",
    answer:
      "可以。奖励的适用范围、条件和形式请直接向咨询方确认，本页不作具体奖励承诺。",
  },
];

export const WEEKDAY_HEADERS = ["一", "二", "三", "四", "五", "六", "日"] as const;

/**
 * Builds Monday-first calendar cells for a given year & 1-based month,
 * tagging any matching MCM training sessions.
 */
export function buildMonthCalendarCells(
  year: number,
  month: number,
  sessions: readonly McmSessionDate[] = MCM_SESSIONS
): CalendarCell[] {
  const firstDayUtc = new Date(Date.UTC(year, month - 1, 1));
  // Convert JS Sun=0..Sat=6 into Mon=0..Sun=6
  const leadingEmpty = (firstDayUtc.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const sessionByDay = new Map<number, McmSessionDate>();
  for (const s of sessions) {
    if (s.year === year && s.month === month) {
      sessionByDay.set(s.day, s);
    }
  }

  const cells: CalendarCell[] = [];
  for (let i = 0; i < leadingEmpty; i++) {
    cells.push({ key: `${year}-${month}-empty-${i}`, day: null, session: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      key: `${year}-${month}-${d}`,
      day: d,
      session: sessionByDay.get(d) ?? null,
    });
  }
  return cells;
}

export function getStageById(stageId: McmStageId): McmStageInfo {
  return MCM_STAGES.find((s) => s.id === stageId) ?? MCM_STAGES[0];
}

export function getSessionByIso(iso: string | null): McmSessionDate | null {
  if (!iso) return null;
  return MCM_SESSIONS.find((s) => s.iso === iso) ?? null;
}
