export type CatalogTrack = "hardware" | "ai" | "mcm" | "project";
export type CatalogLevel = "beginner" | "intermediate" | "open";
export type CatalogStatus = "open" | "teaming" | "scheduled";

export interface ClubProgramItem {
  code: string;
  id: string;
  title: string;
  subtitle: string;
  term: string;
  status: CatalogStatus;
  statusLabel: string;
  track: CatalogTrack;
  trackLabel: string;
  level: CatalogLevel;
  levelLabel: string;
  schedule: string;
  commitment: string;
  location: string;
  summary: string;
  highlights: string[];
  actionLabel: string;
  actionTarget: "projects" | "mcm" | "matching" | "recruitment" | "events" | "surveys";
  botFollowUp: string;
}

export interface CatalogFilters {
  tracks: CatalogTrack[];
  levels: CatalogLevel[];
  statuses: CatalogStatus[];
}

export interface StoryRailCard {
  id: string;
  index: string;
  category: string;
  eyebrow: string;
  title: string;
  hook: string;
  meta: string;
  body: string[];
  keyFacts: { label: string; value: string }[];
  actionLabel: string;
  actionTarget: "events-archive" | "events-competition" | "mcm" | "projects" | "surveys";
}

export interface ClubFaqItem {
  id: string;
  question: string;
  answer: string;
  followUpPrompt: string;
}

export const CLUB_PROGRAMS: ClubProgramItem[] = [
  {
    code: "IOT 101",
    id: "embedded-hardware",
    title: "嵌入式与智能硬件组",
    subtitle: "从传感器、单片机到边缘原型",
    term: "全年滚动 · 随时加入",
    status: "open",
    statusLabel: "开放加入",
    track: "hardware",
    trackLabel: "智能硬件",
    level: "beginner",
    levelLabel: "零基础友好",
    schedule: "每周主题实验与自由焊板讨论",
    commitment: "每周 3–5 小时",
    location: "太仓校区 · 物联网社实验空间",
    summary:
      "面向想从零摸到真实硬件的同学。从认识单片机、读取传感器信号到完成一块能稳定运行的原型板，在动手中理解软硬件协同。",
    highlights: [
      "基础器件与开发板入门带练，不要求已有电路经验",
      "围绕机械臂、环境感知、智能小车等真实课题迭代",
      "可直接衔接校内外嵌入式与物联网设计竞赛",
    ],
    actionLabel: "浏览项目探索",
    actionTarget: "projects",
    botFollowUp: "零基础参加嵌入式与智能硬件组需要自备设备吗？",
  },
  {
    code: "IOT 102",
    id: "ai-iot-apps",
    title: "AI 与物联网应用组",
    subtitle: "视觉识别、语音交互与边缘智能系统",
    term: "全年滚动 · 随时加入",
    status: "open",
    statusLabel: "开放加入",
    track: "ai",
    trackLabel: "AI 应用",
    level: "beginner",
    levelLabel: "零基础友好",
    schedule: "双周技术分享 + 原型联调",
    commitment: "每周 4–6 小时",
    location: "线上协作 + 校区讨论室",
    summary:
      "让算法走出笔记本与演示文稿。结合视觉检测、大模型交互与物联网终端，把一个有趣的应用场景做成可现场演示的完整原型。",
    highlights: [
      "覆盖计算机视觉、边缘推理与 Web/App 控制端联调",
      "欢迎非技术专业同学参与场景设计与交互验证",
      "按小组协作推进，每学期组织校内原型展示与复盘",
    ],
    actionLabel: "查看应用方向",
    actionTarget: "projects",
    botFollowUp: "非计算机或物联网专业可以参与 AI 与物联网应用组吗？",
  },
  {
    code: "IOT 201",
    id: "mcm-2027-teaming",
    title: "MCM / ICM 2027 美赛互补组队",
    subtitle: "100 题库随机抽 10 题 · 五维思考方式互补",
    term: "2026 秋 – 2027 冬",
    status: "teaming",
    statusLabel: "组队开放",
    track: "mcm",
    trackLabel: "美赛建模",
    level: "open",
    levelLabel: "跨专业组队",
    schedule: "线上 10 题思维测评 → 双向匹配确认",
    commitment: "赛前每周 4–8 小时",
    location: "社团成员工作台 · 线上匹配池",
    summary:
      "不按总分或成绩单排位。从五类思维维度各随机抽取 2 题，用思考切入点的互补帮助你找到建模、编程与论文写作节奏合拍的队友。",
    highlights: [
      "不公开任何个人分数与排名，保护隐私与真实协作体验",
      "互相选择「感兴趣」且双方均同意后，才开放联系方式",
      "提供组队进度跟踪与主办方复核，避免临时失联凑队",
    ],
    actionLabel: "进入美赛专区",
    actionTarget: "mcm",
    botFollowUp: "美赛 2027 互补组队的流程和时间节点是什么？",
  },
  {
    code: "IOT 202",
    id: "mcm-training-camp",
    title: "2027 美赛模型串讲与实战实训",
    subtitle: "第一阶段模型框架 + Modelic 实战衔接",
    term: "2026.12 – 2027.01",
    status: "scheduled",
    statusLabel: "按期开放",
    track: "mcm",
    trackLabel: "美赛建模",
    level: "intermediate",
    levelLabel: "备赛进阶",
    schedule: "12.12 模型串讲 · 01.09 建模实训",
    commitment: "集中培训 + 模拟演练",
    location: "美赛专区发布具体教室与资料",
    summary:
      "围绕美赛高频模型、论文结构与限时破题节奏展开两阶段备赛支持，帮助新老队伍在正式开赛前跑通一次完整协作闭环。",
    highlights: [
      "第一阶段（12.12）系统梳理核心模型与选题拆解思路",
      "第二阶段（01.09）结合 Modelic 实训演练代码与成文协作",
      "登录成员可查看完整培训安排、资料与赛前咨询入口",
    ],
    actionLabel: "查看培训与节点",
    actionTarget: "mcm",
    botFollowUp: "2027 美赛培训和 Modelic 实训怎么报名参加？",
  },
  {
    code: "IOT 301",
    id: "student-led-projects",
    title: "学生自主项目孵化组",
    subtitle: "学生担任项目负责人 · 把问题做成作品",
    term: "常年征集 · 自主立项",
    status: "open",
    statusLabel: "开放加入",
    track: "project",
    trackLabel: "自主立项",
    level: "open",
    levelLabel: "跨专业组队",
    schedule: "提出想法 → 招募伙伴 → 迭代展示",
    commitment: "按项目组自定节奏",
    location: "全校开放 · 项目登记工作台",
    summary:
      "只要你有一个真正在意的问题，就可以在社团里担任项目负责人。社团提供跨专业招人、经验复盘、竞赛日历对接与展示舞台。",
    highlights: [
      "登录成员可直接在线登记项目想法与招募方向",
      "软硬件、设计与产品表达各司其职，不局限于单一学院",
      "优先对接社团整理的全年竞赛日历与往届参赛经验",
    ],
    actionLabel: "去登记我的项目",
    actionTarget: "projects",
    botFollowUp: "我想在物联网社发起一个自己的学生项目，流程是怎样的？",
  },
];

export const CLUB_STORY_RAIL: StoryRailCard[] = [
  {
    id: "story-workshops",
    index: "01",
    category: "往期活动回顾",
    eyebrow: "WORKSHOP ARCHIVE · 现场实践",
    title: "机械臂、电路板与第一次亮起的指示灯",
    hook: "从一次亲手组装与调试开始，把课本里的概念变成桌面上的实体。",
    meta: "活动归档 · 工作坊复盘",
    body: [
      "物联网社的日常不是单向宣讲，而是把大家聚在实验台前：一起拼装机械臂、排查传感器接线、在白板上画系统架构，直到原型真正动起来。",
      "每场工作坊与分享都会沉淀为往期活动归档与复盘笔记，方便错过现场的新同学随时回看、顺着思路继续做下去。",
    ],
    keyFacts: [
      { label: "典型活动", value: "机械臂制作 · 硬件工作坊 · 建模交流" },
      { label: "参与门槛", value: "面向全校 · 零基础可跟练" },
    ],
    actionLabel: "查看往期活动归档",
    actionTarget: "events-archive",
  },
  {
    id: "story-mcm",
    index: "02",
    category: "MCM 2027 互补组队",
    eyebrow: "COMPLEMENTARY TEAMING · 科学匹配",
    title: "用思考方式的互补，替代盲目凑队",
    hook: "不看冷冰冰的总分排名，从五类推理切入点找到节奏合拍的美赛队友。",
    meta: "100 题库 · 五类抽 10 题",
    body: [
      "很多比赛不是输在不会写代码，而是三个人在高压的 96 小时里节奏错位。我们的美赛组队系统从 100 道原创题库中按逻辑、规律、矩阵、空间、综合五类各随机抽 2 题，生成你的思考切入点提示。",
      "整个过程不公开分数与排名，只在双方互相表达意向且同意交换后开放联系方式，让每一支队伍都建立在真诚沟通之上。",
    ],
    keyFacts: [
      { label: "测评机制", value: "五维各抽 2 题 · 不排位不淘汰" },
      { label: "关键节点", value: "12.12 模型串讲 · 01.09 实战实训" },
    ],
    actionLabel: "前往美赛专区",
    actionTarget: "mcm",
  },
  {
    id: "story-competitions",
    index: "03",
    category: "竞赛日历与难度参考",
    eyebrow: "COMPETITION RADAR · 关键节点",
    title: "把全年重要赛事，按时间与难度整理清楚",
    hook: "不再错过报名截止日，也不再盲目跳进不适合当前阶段的赛道。",
    meta: "时间轴排序 · 1–5 难度参考",
    body: [
      "社团持续维护覆盖物联网、人工智能、数学建模与工程创新的竞赛目录，按近期关键时间节点从早到晚自动排列，并标注预计月份与确切日期。",
      "每项赛事附带社团整理的 1–5 级参考难度与赛道说明，帮助大一新手找到第一场练手赛，也帮助高年级团队锁定冲奖目标。",
    ],
    keyFacts: [
      { label: "筛选维度", value: "按赛道类别、关键词与时间节点" },
      { label: "查看方式", value: "登录成员即可解锁完整赛事清单" },
    ],
    actionLabel: "浏览竞赛通知",
    actionTarget: "events-competition",
  },
  {
    id: "story-projects",
    index: "04",
    category: "学生自主项目制",
    eyebrow: "STUDENT-LED LAB · 项目孵化",
    title: "有想法的人，在这里可以直接当项目负责人",
    hook: "不局限于既定选题，带着你想解决的问题找到硬件、软件与设计伙伴。",
    meta: "自主立项 · 跨专业协作",
    body: [
      "在物联网社，项目不是自上而下分派的任务，而是由同学自己发起的探索：从校园便利工具、边缘视觉装置到参赛原型，你可以提出问题、招募队友并主导迭代节奏。",
      "社团提供项目登记入口、工作坊支持与展示复盘机会，让好点子不会只停留在聊天记录里。",
    ],
    keyFacts: [
      { label: "推进节奏", value: "提出问题 → 找伙伴 → 做原型 → 复盘展示" },
      { label: "面向人群", value: "全校各专业本科生与研究生" },
    ],
    actionLabel: "探索学生项目",
    actionTarget: "projects",
  },
  {
    id: "story-surveys",
    index: "05",
    category: "社团问卷与选题共创",
    eyebrow: "COMMUNITY VOICE · 需求征集",
    title: "下一场工作坊讲什么，由你来投票和提议",
    hook: "想学单片机、视觉模型还是论文排版？在问卷中心告诉我们。",
    meta: "独立问卷工作台 · 常年开放",
    body: [
      "我们把活动选题、技能需求调研和体验反馈统一收口在独立的社团问卷中心，确保每一场培训和工作坊都贴近大家真正卡住的地方。",
      "只需几分钟提交你的兴趣方向或活动建议，主办方会在排期时优先响应高频呼声。",
    ],
    keyFacts: [
      { label: "常设内容", value: "学习需求征集 · 活动反馈 · 社团调研" },
      { label: "访问方式", value: "免注册即可参与公开问卷" },
    ],
    actionLabel: "打开问卷中心",
    actionTarget: "surveys",
  },
];

export const CLUB_FAQS: ClubFaqItem[] = [
  {
    id: "faq-beginner",
    question: "不是物联网专业，或者完全零基础也能加入吗？",
    answer:
      "完全可以。物联网社面向西交利物浦大学全校所有专业开放，没有前置技能门槛。项目组和竞赛队不仅需要写代码、焊电路的同学，也同样需要数学建模、交互设计、文档表达与产品规划的伙伴，很多成员都是在这里完成自己的第一个硬件或 AI 原型。",
    followUpPrompt: "我不是物联网专业且零基础，加入后可以从什么方向开始？",
  },
  {
    id: "faq-mcm",
    question: "想参加 2027 美赛，但还没有队友怎么办？",
    answer:
      "可以直接通过社团的「美赛专区」和「互补组队」系统参与。完成 10 道原创思维题后，系统不会公开你的分数或排名，而是根据思考切入点、工具经验与可投入时间为你推荐互补候选人，双方互相确认后再交换联系方式。",
    followUpPrompt: "美赛 2027 互补组队具体怎么报名和匹配队友？",
  },
  {
    id: "faq-commitment",
    question: "平时学业比较忙，社团的时间投入灵活吗？",
    answer:
      "非常灵活。社团没有僵硬的打卡考勤，你可以按自己的学期节奏选择：平时只想听听工作坊和分享，或者在有空的学期集中加入一个学生项目组、备战一场竞赛都可以自由切换。",
    followUpPrompt: "社团平时有哪些固定活动，时间冲突了怎么办？",
  },
  {
    id: "faq-projects",
    question: "学生项目组怎么运作？我可以自己发起项目吗？",
    answer:
      "可以。物联网社采用学生自主项目制，登录成员工作台后即可在「项目探索」页面登记自己的项目构想与所需伙伴。哪怕目前只有一个初步问题，也可以先发出来讨论，社团会协助匹配队友并在关键节点组织复盘与展示。",
    followUpPrompt: "我想发起一个学生项目组，需要准备哪些材料？",
  },
  {
    id: "faq-join",
    question: "怎么正式入会？会费和招新流程在哪里了解？",
    answer:
      "你可以随时进入「招新咨询」页面直接向 24 小时在线的招新助手提问，或者扫描招新页面与首页底部的二维码联系社团负责人、加入招新交流群获取最新入会指引与费用说明。",
    followUpPrompt: "加入物联网社需要交会费吗？现在还能报名吗？",
  },
];

export function filterClubPrograms(
  items: ClubProgramItem[],
  filters: CatalogFilters,
): ClubProgramItem[] {
  return items.filter((item) => {
    const trackOk =
      filters.tracks.length === 0 || filters.tracks.includes(item.track);
    const levelOk =
      filters.levels.length === 0 || filters.levels.includes(item.level);
    const statusOk =
      filters.statuses.length === 0 || filters.statuses.includes(item.status);
    return trackOk && levelOk && statusOk;
  });
}

export function toggleFilterValue<T extends string>(
  current: T[],
  value: T,
): T[] {
  return current.includes(value)
    ? current.filter((v) => v !== value)
    : [...current, value];
}

export function countActiveFilters(filters: CatalogFilters): number {
  return filters.tracks.length + filters.levels.length + filters.statuses.length;
}

export function toggleSavedProgramId(savedIds: string[], id: string): string[] {
  return savedIds.includes(id)
    ? savedIds.filter((item) => item !== id)
    : [...savedIds, id];
}

export function clampRailIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(total - 1, index));
}
