export const dimensions = [
  "logic",
  "pattern",
  "information",
  "decomposition",
  "judgement",
] as const;
export type Dimension = (typeof dimensions)[number];
export const dimensionNames: Record<Dimension, string> = {
  logic: "逻辑分析",
  pattern: "模式识别",
  information: "信息提取",
  decomposition: "问题拆解",
  judgement: "综合判断",
};
export const assessmentCategoryNames: Record<Dimension, string> = {
  logic: "逻辑推理",
  pattern: "数字规律",
  information: "图形矩阵",
  decomposition: "空间想象",
  judgement: "综合推理",
};
export const questionsPerCategory = 2;
export function assessmentImage(id: string, slot: "stem" | number = "stem") {
  return `/api/club/assessment/art/${encodeURIComponent(id)}/${slot}`;
}
export const roles = [
  "问题分析",
  "模型构建",
  "编程与数据处理",
  "论文写作与表达",
  "检查与协调",
];
export const tools = [
  "Python",
  "MATLAB",
  "LaTeX",
  "Excel",
  "R",
  "OR-Tools",
  "暂无经验",
];
export const slots = [
  "工作日白天",
  "工作日晚上",
  "周六白天",
  "周六晚上",
  "周日白天",
  "周日晚上",
];
export const interests = [
  "环境与可持续",
  "社会与公共服务",
  "工程与物联网",
  "经济与商业",
  "数据与人工智能",
  "开放探索",
];
export const efforts = ["认真备赛", "希望了解", "暂时观望"];
export const campuses = ["SIP", "TC"] as const;
export type Profile = {
  nickname: string;
  realName: string;
  studentId: string;
  major: string;
  grade: string;
  college: string;
  campus?: (typeof campuses)[number] | "";
  contact?: string;
  wechat: string;
  email: string;
  hours: string;
  slots: string[];
  roles: string[];
  tools: string[];
  interests: string[];
  effort: string;
  bio: string;
  matchConsent: boolean;
  contactConsent: boolean;
  privacyConsent: boolean;
};
export type BankQuestion = {
  id: string;
  dimension: Dimension;
  title: string;
  context?: string;
  options: string[];
  correct: number;
  explanation: string;
  illustration?: boolean;
  illustratedOptions?: boolean;
};
const array = (v: any, list: readonly string[]) =>
  Array.isArray(v) &&
  v.length <= list.length &&
  new Set(v).size === v.length &&
  v.every((x) => list.includes(x));
export function formatContact(p: { wechat?: string; email?: string; contact?: string }) {
  return [p.wechat && "微信：" + p.wechat, p.email && "邮箱：" + p.email]
    .filter(Boolean).join(" · ") || p.contact || null;
}
export function validateProfile(p: any): asserts p is Profile {
  if (!p || typeof p !== "object") throw Error("请填写个人信息");
  for (const [key, min, max] of [
    ["nickname", 1, 24],
    ["realName", 1, 40],
    ["studentId", 1, 30],
    ["major", 1, 60],
    ["college", 1, 60],
    ["wechat", 1, 60],
    ["email", 1, 254],
    ["bio", 0, 250],
  ] as const) {
    if (
      typeof p[key] !== "string" ||
      p[key].trim().length < min ||
      p[key].length > max
    )
      throw Error(
        "请检查姓名、昵称、学号、专业、学院、联系方式和简介的填写长度",
      );
  }
  if (!campuses.includes(p.campus)) throw Error("请选择校区（SIP 或 TC）。");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim()))
    throw Error("请输入有效的邮箱地址");
  if (
    !["大一", "大二", "大三", "大四", "研究生", "其他"].includes(p.grade) ||
    !["每周 1–3 小时", "每周 4–8 小时", "每周 9 小时以上"].includes(p.hours) ||
    !efforts.includes(p.effort)
  )
    throw Error("请选择年级、投入时间和参赛意愿");
  for (const [key, list] of [
    ["roles", roles],
    ["tools", tools],
    ["slots", slots],
    ["interests", interests],
  ] as const) {
    if (!array(p[key], list) || !p[key].length)
      throw Error("请至少选择一个能力方向、工具经验、可沟通时间和兴趣方向");
  }
  if (p.tools.includes("暂无经验") && p.tools.length > 1)
    throw Error("“暂无经验”不能与其他工具同时选择");
  if (
    p.privacyConsent !== true ||
    typeof p.matchConsent !== "boolean" ||
    typeof p.contactConsent !== "boolean"
  )
    throw Error("请阅读并同意信息使用说明");
}
export function validateBank(q: any) {
  if (
    !q ||
    !dimensions.includes(q.dimension) ||
    typeof q.id !== "string" ||
    !q.id ||
    typeof q.title !== "string" ||
    !q.title.trim() ||
    q.title.length > 500 ||
    (q.context !== undefined &&
      (typeof q.context !== "string" || q.context.length > 2000)) ||
    !Array.isArray(q.options) ||
    q.options.length !== 4 ||
    q.options.some(
      (x: any) => typeof x !== "string" || !x.trim() || x.length > 500,
    ) ||
    new Set(q.options).size !== 4 ||
    !Number.isInteger(q.correct) ||
    q.correct < 0 ||
    q.correct > 3 ||
    typeof q.explanation !== "string" ||
    !q.explanation.trim() ||
    q.explanation.length > 2000
  )
    throw Error("题目需有明确题干、四个不同选项、正确答案和解析");
}
export function publicQuestion(q: BankQuestion) {
  return {
    id: q.id,
    dimension: q.dimension,
    title: q.title,
    context: q.context || "",
    options: q.options,
    illustration: !!q.illustration,
    illustratedOptions: !!q.illustratedOptions,
  };
}
export function createReport(
  snapshot: BankQuestion[],
  answers: Record<string, number>,
  profile: Profile,
) {
  const correct = new Map<Dimension, number>();
  for (const q of snapshot) {
    if (answers[q.id] === q.correct)
      correct.set(q.dimension, (correct.get(q.dimension) ?? 0) + 1);
  }
  // Ties use declared task interests; this is not a precision ranking between domains.
  const preferred: Dimension[] = profile.roles.includes("问题分析")
    ? ["logic", "decomposition", "information", "judgement", "pattern"]
    : profile.roles.includes("编程与数据处理")
      ? ["pattern", "information", "logic", "decomposition", "judgement"]
      : profile.roles.includes("论文写作与表达")
        ? ["information", "judgement", "decomposition", "logic", "pattern"]
        : ["decomposition", "logic", "information", "pattern", "judgement"];
  const selected = preferred.filter((d) => correct.has(d))
    .sort((a, b) => correct.get(b)! - correct.get(a)!).slice(0, 2);
  const tasks: Record<Dimension, string[]> = {
    logic: ["赛题条件梳理", "模型假设检查"],
    pattern: ["结构观察", "规律探索"],
    information: ["资料筛选", "数据核对"],
    decomposition: ["任务分解", "方案设计"],
    judgement: ["方案比较", "结果复核"],
  };
  const description: Record<Dimension, string> = {
    logic: "本次条件推理中，你较好地辨认了条件与结论之间的关系。",
    pattern: "本次数字规律题中，你较好地识别了数列或运算的变化结构。",
    information: "本次图形矩阵题中，你较好地辨认了图形特征之间的关系。",
    decomposition: "本次空间题中，你较好地追踪了方向、位置或视角的变化。",
    judgement: "本次综合推理题中，你较好地结合多项约束比较了可行方案。",
  };
  return {
    directions: selected.map((d) => ({
      dimension: d,
      name: dimensionNames[d],
      label: "本次作答提示",
      description: description[d],
    })),
    summary: selected.length
      ? "本次作答在以下方向提供了积极线索，可结合你的兴趣与项目经历进一步验证。"
      : "本次作答尚不足以形成明确的优势方向。你仍然可以依据兴趣与实际经历参与组队，结果不用于淘汰。",
    tasks: [...new Set(selected.flatMap((d) => tasks[d]))],
    suggestion:
      "可以在一次小组练习中轮换承担分析、工具实践与表达任务，用真实协作补充这次简短测评。",
    notice:
      "每类仅抽两道题，结果仅描述本次作答。最多显示两个方向；本次表现并列时结合自报兴趣选取。不显示总分、具体分数、排名或他人报告。",
  };
}
export function rankCandidates(
  me: any,
  others: any[],
  choices: any[],
  limit = 4,
  requireProfileConsent = true,
) {
  const p: Profile = JSON.parse(me.profile);
  const ownTags = (JSON.parse(me.report || "null")?.directions || []).map(
    (d: any) => d.dimension,
  );
  return others
    .filter(
      (m) => m.id !== me.id && m.status === "active" && !m.team_id && m.report,
    )
    .map((m) => {
      const q: Profile = JSON.parse(m.profile);
      if (requireProfileConsent && !q.matchConsent) return null;
      const sent =
        choices.find((c) => c.source === me.id && c.target === m.id)?.choice ||
        null;
      const received =
        choices.find((c) => c.source === m.id && c.target === me.id)?.choice ||
        null;
      const interested = (source: string, target: string) =>
        choices.some((choice) => choice.source === source && choice.target === target && choice.choice === "interested");
      const reconsider = sent === "pass" && choices.some((choice) =>
        choice.source === me.id && choice.choice === "interested" &&
        interested(choice.target, me.id) && interested(choice.target, m.id),
      );
      if ((sent === "pass" && !reconsider) || received === "pass") return null;
      const commonSlots = q.slots.filter((s) => p.slots.includes(s));
      const addedRoles = q.roles.filter((r) => !p.roles.includes(r));
      const qTags = (JSON.parse(m.report)?.directions || []).map(
        (d: any) => d.dimension,
      );
      const differentTags = qTags.filter((d: string) => !ownTags.includes(d));
      const complementary =
        Math.min(1, addedRoles.length / 2) * 0.75 +
        Math.min(1, differentTags.length / 2) * 0.25;
      const time =
        commonSlots.length /
        Math.max(1, Math.min(p.slots.length, q.slots.length));
      const effort =
        1 - Math.abs(efforts.indexOf(p.effort) - efforts.indexOf(q.effort)) / 2;
      const experience =
        (q.major !== p.major ? 0.4 : 0) +
        Math.min(
          0.6,
          q.tools.filter((t) => t !== "暂无经验" && !p.tools.includes(t))
            .length * 0.3,
        );
      const commonInterests = q.interests.filter((x) =>
        p.interests.includes(x),
      );
      const interest =
        commonInterests.length /
        Math.max(1, Math.min(p.interests.length, q.interests.length));
      const score =
        35 * complementary +
        25 * time +
        20 * effort +
        10 * experience +
        10 * interest;
      const reasons = [
        addedRoles.length
          ? "可补充" + addedRoles.slice(0, 2).join("、")
          : "可尝试轮换承担团队任务",
        commonSlots.length
          ? "沟通时间重合：" + commonSlots.slice(0, 2).join("、")
          : "沟通时间需进一步协调",
        p.effort === q.effort ? "参赛意愿接近" : "建议先沟通备赛目标",
        ...(commonInterests.length ? ["共同兴趣：" + commonInterests[0]] : []),
      ];
      return {
        internalScore: score,
        card: {
          id: m.id,
          nickname: q.nickname,
          major: q.major,
          grade: q.grade,
          bio: q.bio,
          roles: q.roles,
          tools: q.tools,
          slots: q.slots,
          hours: q.hours,
          effort: q.effort,
          interests: q.interests,
          directions: qTags.map((d: Dimension) => dimensionNames[d]),
          sent,
          reconsider,
          received: received === "interested" ? "interested" : null,
          mutual: sent === "interested" && received === "interested",
          contact:
            sent === "interested" &&
            received === "interested" &&
            p.contactConsent &&
            q.contactConsent
              ? formatContact(q)
              : null,
          reasons,
        },
      };
    })
    .filter(Boolean)
    .sort(
      (a: any, b: any) =>
        b.internalScore - a.internalScore || a.card.id.localeCompare(b.card.id),
    )
    .slice(0, limit)
    .map((x: any) => x.card);
}
