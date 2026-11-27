import { competitionCategoryLabel, competitionTags } from "./competition-categories";
import { competitionDateLabel, competitionInfo, sortCompetitionNotices } from "./competition-guide";

export type EventTabKey =
  | "all"
  | "activity"
  | "archive"
  | "competition"
  | "training"
  | "notice"
  | "resource"
  | "team";

export type EventsMode = "activity" | "competition";

export interface ClubNoticeLike {
  id?: string;
  kind?: string;
  title?: string;
  content?: string;
  event_at?: string | null;
  created_at?: string | null;
  location?: string | null;
  photo?: string | null;
  participants?: number;
  competitionInfo?: {
    sortDate: string | null;
    dateLabel: string;
    difficulty: string;
    difficultyReason: string;
    categories?: string[];
  } | null;
}

export interface NoticeSection {
  heading: string | null;
  body: string;
}

export interface DifficultyMeter {
  min: number;
  max: number;
  label: string;
}

export interface LedgerDateBadge {
  primary: string;
  secondary: string;
  isUrgent?: boolean;
}

export interface FanCardTransform {
  offset: number;
  translateX: number;
  translateY: number;
  rotateZ: number;
  scale: number;
  opacity: number;
  zIndex: number;
}

export type FanCardAction =
  | { type: "notice"; notice: ClubNoticeLike }
  | { type: "navigate"; view: string }
  | { type: "external"; href: string }
  | { type: "category"; category: string }
  | { type: "tab"; tab: EventTabKey };

export interface FanDeckCard {
  id: string;
  kicker: string;
  dateLabel: string;
  title: string;
  subtitle: string;
  footerLabel: string;
  accent?: "cobalt" | "emerald" | "amber" | "ink";
  difficulty?: DifficultyMeter | null;
  action: FanCardAction;
}

export const EVENT_TABS: readonly { key: EventTabKey; label: string; shortLabel: string }[] = [
  { key: "all", label: "全部内容", shortLabel: "全部" },
  { key: "activity", label: "活动报名", shortLabel: "活动" },
  { key: "competition", label: "竞赛通知", shortLabel: "竞赛" },
  { key: "training", label: "培训活动", shortLabel: "培训" },
  { key: "archive", label: "往期活动", shortLabel: "往期" },
  { key: "notice", label: "社团公告", shortLabel: "公告" },
  { key: "resource", label: "学习资料", shortLabel: "资料" },
  { key: "team", label: "组队通知", shortLabel: "组队" },
];

export const ACTIVITY_SUB_TABS: readonly { key: EventTabKey; label: string }[] = [
  { key: "all", label: "全部活动" },
  { key: "activity", label: "活动报名" },
  { key: "training", label: "培训活动" },
  { key: "archive", label: "往期活动" },
  { key: "notice", label: "社团公告" },
  { key: "resource", label: "学习资料" },
  { key: "team", label: "组队通知" },
];

export function resolveEventsMode(filter: string): EventsMode {
  return filter === "competition" ? "competition" : "activity";
}

export function countNoticesByTab(notices: ClubNoticeLike[]): Record<EventTabKey, number> {
  const counts: Record<EventTabKey, number> = {
    all: notices.length,
    activity: 0,
    archive: 0,
    competition: 0,
    training: 0,
    notice: 0,
    resource: 0,
    team: 0,
  };
  for (const item of notices) {
    const k = item.kind as EventTabKey | undefined;
    if (k && k !== "all" && k in counts) {
      counts[k] += 1;
    }
  }
  return counts;
}

export function countActivityNotices(notices: ClubNoticeLike[]): number {
  let total = 0;
  for (const item of notices) {
    if (item.kind !== "competition") total += 1;
  }
  return total;
}

export function parseDifficultyLevel(difficulty?: string | null): DifficultyMeter | null {
  if (!difficulty) return null;
  const nums = difficulty
    .match(/\d+/g)
    ?.map((n) => Math.max(1, Math.min(5, Number(n))))
    .filter((n) => Number.isFinite(n));
  if (!nums || nums.length === 0) return null;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return {
    min,
    max,
    label: min === max ? `${min}/5` : `${min}–${max}/5`,
  };
}

export function parseNoticeSections(content?: string | null): NoticeSection[] {
  const raw = (content ?? "").trim();
  if (!raw) return [];

  const regex = /(?:^|\n)【([^】]+)】[ \t]*/g;
  const matches = [...raw.matchAll(regex)];
  if (matches.length === 0) {
    return [{ heading: null, body: raw }];
  }

  const sections: NoticeSection[] = [];
  const lead = raw.slice(0, matches[0].index ?? 0).trim();
  if (lead) {
    sections.push({ heading: null, body: lead });
  }

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const heading = match[1].trim();
    const start = (match.index ?? 0) + match[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? raw.length) : raw.length;
    const body = raw.slice(start, end).trim();
    if (body) {
      sections.push({ heading, body });
    }
  }

  return sections.length ? sections : [{ heading: null, body: raw }];
}

export function extractNoticeSummary(notice: ClubNoticeLike, maxLength = 148): string {
  const info = competitionInfo(notice);
  if (notice.kind === "competition") {
    if (info?.difficultyReason) {
      return truncateText(info.difficultyReason.trim(), maxLength);
    }
    const sections = parseNoticeSections(notice.content);
    const preferred =
      sections.find((s) => s.heading && /时间安排|参赛要求|赛事类别/.test(s.heading)) ??
      sections[0];
    if (preferred) {
      return truncateText(preferred.body.replace(/\s+/g, " ").trim(), maxLength);
    }
  }
  const clean = (notice.content ?? "").replace(/\s+/g, " ").trim();
  return truncateText(clean, maxLength);
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + "…";
}

export function extractDateBadge(notice: ClubNoticeLike, now = Date.now()): LedgerDateBadge {
  const info = competitionInfo(notice);
  if (notice.kind === "competition" && info) {
    if (info.sortDate && /^\d{4}-\d{2}-\d{2}$/.test(info.sortDate)) {
      const [year, month, day] = info.sortDate.split("-");
      const targetTs = Date.parse(`${info.sortDate}T23:59:59+08:00`);
      const daysAway = Number.isFinite(targetTs) ? (targetTs - now) / 86400000 : Infinity;
      return {
        primary: `${month}.${day}`,
        secondary: year,
        isUrgent: daysAway >= 0 && daysAway <= 21,
      };
    }
    if (info.sortDate && /^\d{4}-\d{2}$/.test(info.sortDate)) {
      const [year, month] = info.sortDate.split("-");
      return {
        primary: `${Number(month)} 月`,
        secondary: `预计 ${year}`,
      };
    }
    return {
      primary: "待定",
      secondary: "日程待公布",
    };
  }

  const rawDate = notice.event_at || notice.created_at;
  if (rawDate) {
    const parsed = new Date(rawDate);
    if (!Number.isNaN(parsed.getTime())) {
      const fmt = new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(parsed);
      const y = fmt.find((p) => p.type === "year")?.value ?? "";
      const m = fmt.find((p) => p.type === "month")?.value ?? "";
      const d = fmt.find((p) => p.type === "day")?.value ?? "";
      if (m && d) {
        return {
          primary: `${m}.${d}`,
          secondary: y,
        };
      }
    }
  }

  return {
    primary: "常年",
    secondary: "社团动态",
  };
}

/**
 * Pure cyclic arc-fan geometry for the 3D Kinetic Card Deck.
 * Wraps offsets symmetrically around `activeIndex` so the fan always stays
 * balanced (2 left, 1 center, 2 right) and never collides with flanking arrows.
 */
export function computeFanCardTransform(
  index: number,
  activeIndex: number,
  total: number,
): FanCardTransform {
  const safeTotal = Math.max(1, total);
  const clampedActive = ((activeIndex % safeTotal) + safeTotal) % safeTotal;
  const half = Math.floor(safeTotal / 2);
  let offset = index - clampedActive;
  if (safeTotal >= 3) {
    offset = (((offset % safeTotal) + safeTotal + half) % safeTotal) - half;
  }
  const abs = Math.abs(offset);
  const sign = Math.sign(offset);

  if (abs === 0) {
    return {
      offset: 0,
      translateX: 0,
      translateY: -10,
      rotateZ: 0,
      scale: 1,
      opacity: 1,
      zIndex: 30,
    };
  }

  if (abs === 1) {
    return {
      offset,
      translateX: sign * 212,
      translateY: 14,
      rotateZ: sign * 4.4,
      scale: 0.93,
      opacity: 0.96,
      zIndex: 20,
    };
  }

  if (abs === 2) {
    return {
      offset,
      translateX: sign * 392,
      translateY: 42,
      rotateZ: sign * 8.6,
      scale: 0.85,
      opacity: 0.88,
      zIndex: 10,
    };
  }

  return {
    offset,
    translateX: sign * 392,
    translateY: 56,
    rotateZ: sign * 11,
    scale: 0.78,
    opacity: 0,
    zIndex: 1,
  };
}

const DEFAULT_ACTIVITY_DECK_CARDS: FanDeckCard[] = [
  {
    id: "anchor-projects",
    kicker: "原型实验室 · 自主立项",
    dateLabel: "常年开放",
    title: "嵌入式硬件与 AI 自主项目组",
    subtitle: "零基础跟练入门课题，或带着想法直接发起跨专业项目招人。",
    footerLabel: "进入项目探索",
    accent: "emerald",
    action: { type: "navigate", view: "projects" },
  },
  {
    id: "anchor-mcm-stage1",
    kicker: "美赛培训 · 第一阶段",
    dateLabel: "12.12",
    title: "2027 美赛模型串讲与思路拆解",
    subtitle: "从开放赛题提炼核心约束，搭建可落地的建模与编程协作框架。",
    footerLabel: "查看美赛专区",
    accent: "cobalt",
    action: { type: "navigate", view: "mcm" },
  },
  {
    id: "anchor-mcm-modelic",
    kicker: "美赛实训 · 实战衔接",
    dateLabel: "01.09",
    title: "Modelic 建模实训与 96 小时演练",
    subtitle: "围绕真实往届赛题完成建模、代码验证与英文论文分工实战。",
    footerLabel: "前往实训安排",
    accent: "cobalt",
    action: { type: "navigate", view: "mcm" },
  },
  {
    id: "anchor-surveys",
    kicker: "社区共创 · 选题征集",
    dateLabel: "常年征集",
    title: "下一场动手工作坊由你定题",
    subtitle: "焊板、视觉模型部署或 LaTeX 排版，高票需求直接进入排期。",
    footerLabel: "前往问卷中心",
    accent: "ink",
    action: { type: "external", href: "/surveys" },
  },
  {
    id: "anchor-archive",
    kicker: "往期活动 · 复盘归档",
    dateLabel: "随时回看",
    title: "动手工作坊笔记与实践沉淀",
    subtitle: "错过现场也能按机械臂、电路焊接与算法复盘资料顺着思路继续实践。",
    footerLabel: "浏览往期归档",
    accent: "emerald",
    action: { type: "tab", tab: "archive" },
  },
];

const DEFAULT_COMPETITION_DECK_CARDS: FanDeckCard[] = [
  {
    id: "track-robotics",
    kicker: "机器人与智能车 · 机电协同",
    dateLabel: "2026–2027",
    title: "ROBOCON 与全国大学生智能汽车竞赛",
    subtitle: "覆盖自主导航、控制算法、机械结构与多传感器融合实车演练。",
    footerLabel: "按机器人方向筛选",
    accent: "emerald",
    difficulty: { min: 4, max: 5, label: "4–5/5" },
    action: { type: "category", category: "robotics" },
  },
  {
    id: "track-ai",
    kicker: "人工智能 · 行业与国赛",
    dateLabel: "2026–2027",
    title: "昇腾 AI 算子与智能车视觉赛道",
    subtitle: "涵盖算子优化、视觉识别与自主决策控制等高阶工程挑战。",
    footerLabel: "按 AI 方向筛选",
    accent: "cobalt",
    difficulty: { min: 4, max: 5, label: "4–5/5" },
    action: { type: "category", category: "ai" },
  },
  {
    id: "track-chips",
    kicker: "电子与芯片 · 核心硬核赛道",
    dateLabel: "春季 — 夏季",
    title: "全国电赛 TI 杯 · 集创赛 · 嵌入式芯片",
    subtitle: "覆盖电路设计、FPGA、嵌入式系统与芯片验证的全年核心赛事。",
    footerLabel: "按电子芯片筛选",
    accent: "emerald",
    difficulty: { min: 3, max: 5, label: "3–5/5" },
    action: { type: "category", category: "chips" },
  },
  {
    id: "track-modeling",
    kicker: "数学建模 · 互补组队",
    dateLabel: "01.29 开赛",
    title: "MCM / ICM 2027 国际数学建模竞赛",
    subtitle: "结合社团十题思维光谱测评，匹配建模、代码与写作互补搭档。",
    footerLabel: "进入美赛专区",
    accent: "cobalt",
    difficulty: { min: 4, max: 4, label: "4/5" },
    action: { type: "navigate", view: "mcm" },
  },
  {
    id: "track-software",
    kicker: "软件与算法 · 个人与团队",
    dateLabel: "11月 — 6月",
    title: "华为 ICT 大赛 · 蓝桥杯软件与算法",
    subtitle: "梯度覆盖算法训练、云计算、创新系统原型与算子挑战赛道。",
    footerLabel: "按软件算法筛选",
    accent: "cobalt",
    difficulty: { min: 2, max: 4, label: "2–4/5" },
    action: { type: "category", category: "software" },
  },
];

export function buildActivityDeck(
  notices: ClubNoticeLike[],
  eventLabel: (n: ClubNoticeLike) => string | undefined,
): FanDeckCard[] {
  const nonCompetition = notices.filter((n) => n.kind !== "competition");
  const liveCards: FanDeckCard[] = nonCompetition.slice(0, 5).map((item, idx) => {
    const badge = extractDateBadge(item);
    return {
      id: `live-act-${item.id || idx}`,
      kicker: eventLabel(item) || "社团动态",
      dateLabel: badge.primary,
      title: item.title || "社团活动通知",
      subtitle: extractNoticeSummary(item, 72) || "点击查看活动时间、地点与报名方式。",
      footerLabel: "查看活动详情",
      accent: item.kind === "activity" || item.kind === "training" ? "emerald" : "cobalt",
      action: { type: "notice", notice: item },
    };
  });

  const combined = [...liveCards];
  for (const fallback of DEFAULT_ACTIVITY_DECK_CARDS) {
    if (combined.length >= 5) break;
    combined.push(fallback);
  }

  return combined;
}

export function buildCompetitionDeck(
  competitionNotices: ClubNoticeLike[],
  canViewCompetitions: boolean,
): FanDeckCard[] {
  if (canViewCompetitions && competitionNotices.length > 0) {
    const sorted = sortCompetitionNotices(competitionNotices).slice(0, 5);
    const liveCards: FanDeckCard[] = sorted.map((item, idx) => {
      const badge = extractDateBadge(item);
      const info = competitionInfo(item);
      const diff = parseDifficultyLevel(info?.difficulty);
      const tags = competitionTags(item).slice(0, 2).map(competitionCategoryLabel).join(" · ");
      return {
        id: `live-comp-${item.id || idx}`,
        kicker: tags || "全年竞赛目录",
        dateLabel: badge.primary,
        title: item.title || "竞赛通知",
        subtitle: extractNoticeSummary(item, 68) || competitionDateLabel(item),
        footerLabel: "阅读赛事细则",
        accent: idx % 2 === 0 ? "cobalt" : "emerald",
        difficulty: diff,
        action: { type: "notice", notice: item },
      };
    });
    const combined = [...liveCards];
    for (const fallback of DEFAULT_COMPETITION_DECK_CARDS) {
      if (combined.length >= 5) break;
      combined.push(fallback);
    }
    return combined;
  }

  return [...DEFAULT_COMPETITION_DECK_CARDS];
}
