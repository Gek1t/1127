export interface ScheduleFallbackItem {
  date: string;
  kind: string;
  title: string;
  target: "mcm" | "surveys" | "events";
}

export interface TerritoryChapter {
  id: "lab" | "arena" | "community";
  index: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  summary: string;
  highlights: { label: string; detail: string }[];
  primaryActionLabel: string;
  primaryTarget: "projects" | "events" | "surveys";
  secondaryActionLabel?: string;
  secondaryFilter?: "archive" | "competition";
  diagramTag: string;
  diagramMeta: string;
}

export interface McmDimension {
  id: string;
  num: string;
  name: string;
  shortNote: string;
  roleTitle: string;
  roleDesc: string;
  teamFit: string;
  prismColor: string;
}

export interface ClosingFaqItem {
  id: string;
  question: string;
  answer: string;
  followUpPrompt: string;
}

export interface MemberAuthSnapshot {
  authenticated?: boolean;
  mustChange?: boolean;
  profile?: unknown;
}

export const EDITORIAL_COORDINATES: string[] = [
  "太仓校区 · 物联网学院直属",
  "面向全校 · 不限专业背景",
  "学生自主项目制 · 真实原型驱动",
];

export const FALLBACK_SCHEDULE: ScheduleFallbackItem[] = [
  {
    date: "12.12",
    kind: "美赛培训",
    title: "2027 美赛模型串讲（第一阶段）",
    target: "mcm",
  },
  {
    date: "01.09",
    kind: "美赛实训",
    title: "Modelic 建模实训与实战衔接",
    target: "mcm",
  },
  {
    date: "常年",
    kind: "需求征集",
    title: "提交你想参加的工作坊与分享主题",
    target: "surveys",
  },
];

export const CLUB_TERRITORIES: TerritoryChapter[] = [
  {
    id: "lab",
    index: "01",
    shortTitle: "原型实验室",
    title: "硬件与 AI 原型实验室",
    subtitle: "从传感器、单片机、边缘视觉到学生自主立项",
    summary:
      "在物联网社，项目不是自上而下分派的作业。无论你想从零点亮第一块开发板、联调视觉识别模型，还是带着自己的问题担任项目负责人，这里都有实验台与跨专业伙伴陪你跑通真实原型。",
    highlights: [
      {
        label: "协作方式",
        detail: "学生担任项目负责人，软硬件、算法与交互设计跨专业协同",
      },
      {
        label: "进入方式",
        detail: "零基础可跟练入门课题，有想法可直接在线登记立项招人",
      },
    ],
    primaryActionLabel: "进入项目探索与登记",
    primaryTarget: "projects",
    diagramTag: "PROTOTYPE LAB",
    diagramMeta: "硬件传感 · 边缘智能 · 自主立项",
  },
  {
    id: "arena",
    index: "02",
    shortTitle: "竞赛与工作坊",
    title: "全年竞赛日历与工作坊",
    subtitle: "机械臂与电路动手复盘 · 全年赛事时间轴与 1–5 难度参考",
    summary:
      "把校园里零散的竞赛通知和工作坊经验整理成清晰的时间轴。每项赛事标注预计月份、关键节点与 1–5 级参考难度，每场机械臂组装、焊板与建模分享都沉淀为可回看的往期归档。",
    highlights: [
      {
        label: "赛事目录",
        detail: "覆盖物联网、人工智能、数学建模与工程创新，按近期节点排序",
      },
      {
        label: "往期归档",
        detail: "错过现场也能按工作坊复盘笔记顺着思路继续做下去",
      },
    ],
    primaryActionLabel: "查看竞赛日历与通知",
    primaryTarget: "events",
    secondaryActionLabel: "浏览往期活动归档",
    secondaryFilter: "archive",
    diagramTag: "CALENDAR & ARCHIVE",
    diagramMeta: "时间轴排序 · 1–5 级难度参考",
  },
  {
    id: "community",
    index: "03",
    shortTitle: "社区共创问卷",
    title: "选题投票与成员共创",
    subtitle: "下一场工作坊讲什么、拆解哪类工具，由你的真实卡点决定",
    summary:
      "社团维护独立的问卷中心，长期收集大家想学的技术方向、工作坊选题和活动反馈。免注册即可填写公开问卷，高频呼声会直接进入下月排期。",
    highlights: [
      {
        label: "常设调研",
        detail: "单片机入门、视觉模型部署、LaTeX 排版与竞赛复盘主题投票",
      },
      {
        label: "开放参与",
        detail: "全校同学均可提交提议，参与节奏按个人学期空余自由切换",
      },
    ],
    primaryActionLabel: "打开独立问卷中心",
    primaryTarget: "surveys",
    diagramTag: "OPEN CO-CREATION",
    diagramMeta: "选题征集 · 免注册参与",
  },
];

export const MCM_SPECTRUM_DIMENSIONS: McmDimension[] = [
  {
    id: "logic",
    num: "01",
    name: "逻辑推理",
    shortNote: "条件推导与反证",
    roleTitle: "假设推演与漏洞校验",
    roleDesc:
      "擅长从模糊的开放赛题里拆出核心约束，建立严密前提并在模型跑偏前用反例及时止损。",
    teamFit: "最适合与「空间想象」或「综合推理」型队友互补搭档",
    prismColor: "#0F5BD6",
  },
  {
    id: "number",
    num: "02",
    name: "数字规律",
    shortNote: "序列与数量结构",
    roleTitle: "数据建模与灵敏度分析",
    roleDesc:
      "对数值变化、序列趋势与统计特征高度敏感，能快速把真实数据翻译成可验证的参数与评价指标。",
    teamFit: "最适合与擅长结构抽象的「图形矩阵」型队友配合",
    prismColor: "#2563EB",
  },
  {
    id: "matrix",
    num: "03",
    name: "图形矩阵",
    shortNote: "规则迁移与模式",
    roleTitle: "跨题型方法迁移与框架抽象",
    roleDesc:
      "善于识别隐藏规则并把经典模型灵活改写到新场景，帮队伍在开赛前 12 小时迅速确定解题主干。",
    teamFit: "最适合与「数字规律」及「逻辑推理」型队友形成闭环",
    prismColor: "#10B981",
  },
  {
    id: "spatial",
    num: "04",
    name: "空间想象",
    shortNote: "几何与视角变换",
    roleTitle: "物理系统建模与可视化呈现",
    roleDesc:
      "擅长把复杂动态过程转化为直观的几何关系、拓扑结构与高质量论文图表，让评委一眼看懂核心洞见。",
    teamFit: "最适合与「逻辑推理」及「数字规律」型队友分工协同",
    prismColor: "#F59E0B",
  },
  {
    id: "synthesis",
    num: "05",
    name: "综合推理",
    shortNote: "多条件协同判断",
    roleTitle: "全局节奏统筹与论文叙事",
    roleDesc:
      "在 96 小时高压赛程中平衡建模、编程与成文进度，把零散结论编织成逻辑自洽、论据扎实的完整论文。",
    teamFit: "团队粘合剂，能放大任意两种专项思维队友的产出效率",
    prismColor: "#7C3AED",
  },
];

export const MCM_FLOW_STEPS: { step: string; title: string; note: string }[] = [
  {
    step: "STEP 01",
    title: "100 题库随机抽 10 题",
    note: "五类思维各抽 2 题，生成你的思考切入点画像",
  },
  {
    step: "STEP 02",
    title: "全程不公开分数与排名",
    note: "拒绝按成绩单筛选，只推荐思考方式互补的候选人",
  },
  {
    step: "STEP 03",
    title: "双向确认后再交换联系",
    note: "双方均表达意向并同意后才解锁联系方式，防失联凑队",
  },
];

export const CLOSING_FAQS: ClosingFaqItem[] = [
  {
    id: "faq-beginner",
    question: "不是物联网专业，或者完全零基础也能加入吗？",
    answer:
      "完全可以。物联网社面向西交利物浦大学全校所有专业开放，没有前置技能门槛。项目组和竞赛队不仅需要写代码、焊电路的同学，也同样需要数学建模、交互设计、文档表达与产品规划的伙伴，很多成员都是在这里完成自己的第一个硬件或 AI 原型。",
    followUpPrompt: "我不是物联网专业且零基础，加入后可以从什么方向开始？",
  },
  {
    id: "faq-commitment",
    question: "平时学业比较忙，社团的时间投入灵活吗？",
    answer:
      "非常灵活。社团没有僵硬的打卡考勤，你可以按自己的学期节奏自由切换：课业紧张时只听工作坊和分享，有空余的学期再集中加入项目组或备战竞赛。",
    followUpPrompt: "社团平时有哪些固定活动，时间冲突了怎么办？",
  },
  {
    id: "faq-projects",
    question: "我有自己的想法，能在社团里自己发起项目吗？",
    answer:
      "可以。物联网社采用学生自主项目制，登录成员工作台后即可在「项目探索」页面登记项目构想与所需伙伴。哪怕目前只有一个初步问题，也可以先发出来讨论，社团会协助匹配队友并在关键节点组织复盘展示。",
    followUpPrompt: "我想发起一个学生项目组，需要准备哪些材料？",
  },
  {
    id: "faq-join",
    question: "怎么正式入会？会费和招新流程在哪里了解？",
    answer:
      "你可以随时进入「招新咨询」页面向 24 小时在线的招新助手提问，或扫描下方二维码联系社团负责人、加入招新交流群获取最新入会指引与费用说明。",
    followUpPrompt: "加入物联网社需要交会费吗？现在还能报名吗？",
  },
];

export function clampChapterIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(total - 1, Math.trunc(index)));
}

export function getMcmDimensionById(id: string): McmDimension {
  return (
    MCM_SPECTRUM_DIMENSIONS.find((item) => item.id === id) ??
    MCM_SPECTRUM_DIMENSIONS[0]
  );
}

export function resolveMemberDestination(
  me: MemberAuthSnapshot,
): "password" | "member" | "join" | "login" {
  if (me.mustChange) return "password";
  if (me.profile) return "member";
  if (me.authenticated) return "join";
  return "login";
}

export function shouldActivateClosingTheater(
  rectTop: number,
  viewportHeight: number,
  scrollRemaining: number,
  currentlyActive: boolean,
): boolean {
  if (viewportHeight <= 0) return false;
  if (currentlyActive) {
    // Wider exit hysteresis when scrolling back up so boundary resting never flickers
    return rectTop <= viewportHeight * 0.68 || scrollRemaining <= 110;
  }
  return rectTop <= viewportHeight * 0.56 || scrollRemaining <= 72;
}

