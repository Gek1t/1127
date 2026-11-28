import {
  type Dimension,
  type Profile,
  dimensionNames,
} from "../app/club-domain";
import type { SchemaDatabase } from "./ensure-schema";
import { DEVELOPER_ACCOUNT_ID, DEVELOPER_USERNAME } from "./seed-developer-account";

export interface DemoMatchingPeerSpec {
  id: string;
  currentSize: 1 | 2;
  profile: Profile;
  dimensions: [Dimension, Dimension];
}

const DIMENSION_DESCRIPTIONS: Record<Dimension, string> = {
  logic: "本次条件推理中，你较好地辨认了条件与结论之间的关系。",
  pattern: "本次数字规律题中，你较好地识别了数列或运算的变化结构。",
  information: "本次图形矩阵题中，你较好地辨认了图形特征之间的关系。",
  decomposition: "本次空间题中，你较好地追踪了方向、位置或视角的变化。",
  judgement: "本次综合推理题中，你较好地结合多项约束比较了可行方案。",
};

const DIMENSION_TASKS: Record<Dimension, string[]> = {
  logic: ["赛题条件梳理", "模型假设检查"],
  pattern: ["结构观察", "规律探索"],
  information: ["资料筛选", "数据核对"],
  decomposition: ["任务分解", "方案设计"],
  judgement: ["方案比较", "结果复核"],
};

export function buildDemoReport(dims: [Dimension, Dimension]) {
  return {
    directions: dims.map((d) => ({
      dimension: d,
      name: dimensionNames[d],
      label: "本次作答提示",
      description: DIMENSION_DESCRIPTIONS[d],
    })),
    summary:
      "本次作答在以下方向提供了积极线索，可结合你的兴趣与项目经历进一步验证。",
    tasks: [...new Set(dims.flatMap((d) => DIMENSION_TASKS[d]))],
    suggestion:
      "可以在一次小组练习中轮换承担分析、工具实践与表达任务，用真实协作补充这次简短测评。",
    notice:
      "每类仅抽两道题，结果仅描述本次作答。最多显示两个方向；本次表现并列时结合自报兴趣选取。不显示总分、具体分数、排名或他人报告。",
  };
}

export const DEMO_MUTUAL_PEER_ID = "demo-member-01";
export const DEMO_WAITING_PEER_IDS = ["demo-member-02", "demo-member-03"] as const;
export const DEMO_INCOMING_PEER_ID = "demo-member-04";

/**
 * 9 realistic club peers + developer account = 10 active assessed members
 * so the 10-person competition matching threshold is unlocked out of the box.
 */
export const DEMO_MATCHING_PEERS: DemoMatchingPeerSpec[] = [
  {
    id: DEMO_MUTUAL_PEER_ID,
    currentSize: 1,
    dimensions: ["information", "judgement"],
    profile: {
      nickname: "林知遥",
      realName: "林知遥",
      studentId: "2301018",
      major: "应用数学",
      grade: "大三",
      college: "理学院",
      campus: "SIP",
      wechat: "linzhiyao_mcm",
      email: "zhiyao.lin23@student.xjtlu.edu.cn",
      hours: "每周 9 小时以上",
      slots: ["工作日晚上", "周六白天", "周日白天"],
      roles: ["模型构建", "论文写作与表达"],
      tools: ["MATLAB", "LaTeX", "Python"],
      interests: ["工程与物联网", "数据与人工智能"],
      effort: "认真备赛",
      bio: "擅长微分方程与优化建模，负责过两次校内模拟赛论文排版与灵敏度分析。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
  {
    id: "demo-member-02",
    currentSize: 1,
    dimensions: ["decomposition", "logic"],
    profile: {
      nickname: "陈叙白",
      realName: "陈叙白",
      studentId: "2304109",
      major: "物联网工程",
      grade: "大三",
      college: "智能工程学院",
      campus: "TC",
      wechat: "xubai_iot",
      email: "xubai.chen23@student.xjtlu.edu.cn",
      hours: "每周 4–8 小时",
      slots: ["工作日晚上", "周六白天", "周日晚上"],
      roles: ["问题分析", "检查与协调"],
      tools: ["Python", "Excel", "LaTeX"],
      interests: ["工程与物联网", "环境与可持续"],
      effort: "认真备赛",
      bio: "太仓校区物联网社成员，偏好拆解工程约束与梳理整篇论文的逻辑闭环。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
  {
    id: "demo-member-03",
    currentSize: 1,
    dimensions: ["judgement", "information"],
    profile: {
      nickname: "周明轩",
      realName: "周明轩",
      studentId: "2402077",
      major: "金融数学",
      grade: "大二",
      college: "商学院",
      campus: "SIP",
      wechat: "mingxuan_fm",
      email: "mingxuan.zhou24@student.xjtlu.edu.cn",
      hours: "每周 4–8 小时",
      slots: ["周六白天", "周六晚上", "周日白天"],
      roles: ["论文写作与表达", "模型构建"],
      tools: ["LaTeX", "R", "Excel"],
      interests: ["经济与商业", "社会与公共服务"],
      effort: "认真备赛",
      bio: "熟悉英文学术写作与统计可视化，希望冲刺 MCM C/F 题方向。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
  {
    id: DEMO_INCOMING_PEER_ID,
    currentSize: 1,
    dimensions: ["pattern", "information"],
    profile: {
      nickname: "苏清禾",
      realName: "苏清禾",
      studentId: "2306214",
      major: "数据科学与大数据技术",
      grade: "大三",
      college: "智能工程学院",
      campus: "TC",
      wechat: "qinghe_ds",
      email: "qinghe.su23@student.xjtlu.edu.cn",
      hours: "每周 9 小时以上",
      slots: ["工作日晚上", "周六白天", "周日白天"],
      roles: ["编程与数据处理", "论文写作与表达"],
      tools: ["Python", "LaTeX", "R"],
      interests: ["数据与人工智能", "工程与物联网"],
      effort: "认真备赛",
      bio: "熟悉时间序列预测、特征工程和英文图表美化，可承接代码实现与结果写作。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
  {
    id: "demo-member-05",
    currentSize: 1,
    dimensions: ["pattern", "decomposition"],
    profile: {
      nickname: "顾延舟",
      realName: "顾延舟",
      studentId: "2405312",
      major: "机器人工程",
      grade: "大二",
      college: "智能工程学院",
      campus: "TC",
      wechat: "yanzhou_robo",
      email: "yanzhou.gu24@student.xjtlu.edu.cn",
      hours: "每周 4–8 小时",
      slots: ["工作日晚上", "周六晚上", "周日白天"],
      roles: ["编程与数据处理", "问题分析"],
      tools: ["Python", "MATLAB", "OR-Tools"],
      interests: ["工程与物联网", "数据与人工智能"],
      effort: "认真备赛",
      bio: "熟悉仿真控制与路径优化算法，可以快速把数学模型写成可复现脚本。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
  {
    id: "demo-member-06",
    currentSize: 1,
    dimensions: ["judgement", "logic"],
    profile: {
      nickname: "许嘉宁",
      realName: "许嘉宁",
      studentId: "2303155",
      major: "经济与金融",
      grade: "大三",
      college: "商学院",
      campus: "SIP",
      wechat: "jianing_econ",
      email: "jianing.xu23@student.xjtlu.edu.cn",
      hours: "每周 4–8 小时",
      slots: ["工作日白天", "周六白天", "周日白天"],
      roles: ["论文写作与表达", "检查与协调"],
      tools: ["LaTeX", "Excel", "R"],
      interests: ["经济与商业", "环境与可持续"],
      effort: "认真备赛",
      bio: "擅长文献检索、英文摘要打磨与团队时间推进，曾任校赛文档负责人。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
  {
    id: "demo-member-07",
    currentSize: 1,
    dimensions: ["decomposition", "pattern"],
    profile: {
      nickname: "陆沉",
      realName: "陆沉",
      studentId: "2307089",
      major: "智能制造工程",
      grade: "大三",
      college: "智能工程学院",
      campus: "TC",
      wechat: "luchen_im",
      email: "chen.lu23@student.xjtlu.edu.cn",
      hours: "每周 4–8 小时",
      slots: ["工作日晚上", "周六白天", "周日晚上"],
      roles: ["模型构建", "编程与数据处理"],
      tools: ["MATLAB", "Python", "OR-Tools"],
      interests: ["工程与物联网", "环境与可持续"],
      effort: "认真备赛",
      bio: "偏好运筹调度与多目标优化模型，期待与论文和数据分析队友合作。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
  {
    id: "demo-member-08",
    currentSize: 2,
    dimensions: ["logic", "information"],
    profile: {
      nickname: "沈星辞",
      realName: "沈星辞",
      studentId: "2401190",
      major: "信息与计算科学",
      grade: "大二",
      college: "理学院",
      campus: "SIP",
      wechat: "xingci_ics",
      email: "xingci.shen24@student.xjtlu.edu.cn",
      hours: "每周 9 小时以上",
      slots: ["工作日晚上", "周六白天", "周日白天"],
      roles: ["模型构建", "编程与数据处理"],
      tools: ["MATLAB", "Python", "LaTeX"],
      interests: ["数据与人工智能", "开放探索"],
      effort: "认真备赛",
      bio: "目前已有建模+编程两人小队，正在寻找擅长英文论文与图表表达的第三位队友。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
  {
    id: "demo-member-09",
    currentSize: 1,
    dimensions: ["pattern", "judgement"],
    profile: {
      nickname: "唐闻溪",
      realName: "唐闻溪",
      studentId: "2408042",
      major: "人工智能与先进计算",
      grade: "大二",
      college: "智能工程学院",
      campus: "TC",
      wechat: "wenxi_ai",
      email: "wenxi.tang24@student.xjtlu.edu.cn",
      hours: "每周 4–8 小时",
      slots: ["工作日晚上", "周六晚上", "周日白天"],
      roles: ["编程与数据处理", "检查与协调"],
      tools: ["Python", "OR-Tools", "LaTeX"],
      interests: ["数据与人工智能", "工程与物联网"],
      effort: "希望了解",
      bio: "熟悉机器学习实验验证与消融对比，乐于协助复核公式和图表细节。",
      matchConsent: true,
      contactConsent: true,
      privacyConsent: true,
    },
  },
];

/**
 * Idempotently provisions a realistic 10-member matching pool (developer + 9 peers)
 * with pre-populated MCM entries and an initial selection state:
 * - Developer has selected 3 peers: 1 mutual match (contact unlocked) + 2 waiting
 * - 1 additional peer has selected developer (incoming interest)
 *
 * Only seeds initial choices/entries once (when demo-member-01 does not yet exist)
 * so subsequent user edits, withdrawals, or cancellations are preserved.
 */
export async function ensureMatchingDemoPool(db: SchemaDatabase): Promise<void> {
  const now = new Date().toISOString();

  // Resolve developer account id (could be custom if already created before default seed)
  const devRow = await db
    .prepare("SELECT id FROM club_accounts WHERE username=?")
    .bind(DEVELOPER_USERNAME)
    .first<{ id: string }>();
  const devId = devRow?.id ?? DEVELOPER_ACCOUNT_ID;

  // Ensure developer has an assessment report so they count toward the 10-person pool
  // and can immediately access #matching after signing in.
  const devReport = JSON.stringify(buildDemoReport(["logic", "decomposition"]));
  await db
    .prepare(
      "UPDATE club_members SET report=?, assessment_id=COALESCE(assessment_id,'demo-dev-report') WHERE id=? AND report IS NULL",
    )
    .bind(devReport, devId)
    .run();

  const alreadySeeded = await db
    .prepare("SELECT id FROM club_members WHERE id=?")
    .bind(DEMO_MUTUAL_PEER_ID)
    .first<{ id: string }>();

  if (alreadySeeded) {
    // Heal legacy dev entry where pre-existing current_size=2 conflicted with size-1 demo mutual match
    await db
      .prepare(`
        UPDATE club_competition_entries
        SET current_size=1
        WHERE competition_id='mcm' AND member_id=? AND current_size=2
          AND NOT EXISTS(SELECT 1 FROM club_competition_rosters WHERE competition_id='mcm' AND member_id=?)
          AND EXISTS(SELECT 1 FROM club_competition_choices WHERE competition_id='mcm' AND source=? AND target=?)
          AND EXISTS(SELECT 1 FROM club_competition_choices WHERE competition_id='mcm' AND source=? AND target=?)
      `)
      .bind(devId, devId, devId, DEMO_MUTUAL_PEER_ID, DEMO_MUTUAL_PEER_ID, devId)
      .run();
    return;
  }

  for (const peer of DEMO_MATCHING_PEERS) {
    const reportJson = JSON.stringify(buildDemoReport(peer.dimensions));
    await db
      .prepare(
        "INSERT OR IGNORE INTO club_members(id,profile,report,assessment_id,team_id,status,created_at,updated_at) VALUES(?,?,?,?,NULL,'active',?,?)",
      )
      .bind(
        peer.id,
        JSON.stringify(peer.profile),
        reportJson,
        `demo-report-${peer.id}`,
        now,
        now,
      )
      .run();

    await db
      .prepare(
        "INSERT OR IGNORE INTO club_competition_entries(competition_id,member_id,team_size,current_size,joined_at) VALUES('mcm',?,3,?,?)",
      )
      .bind(peer.id, peer.currentSize, now)
      .run();
  }

  // Enroll developer in MCM (1 person) when not already locked into a confirmed roster
  await db
    .prepare(`
      INSERT INTO club_competition_entries(competition_id,member_id,team_size,current_size,joined_at)
      VALUES('mcm',?,3,1,?)
      ON CONFLICT(competition_id,member_id) DO UPDATE SET current_size=1
      WHERE NOT EXISTS(SELECT 1 FROM club_competition_rosters WHERE competition_id='mcm' AND member_id=?)
    `)
    .bind(devId, now, devId)
    .run();

  // Pre-seed realistic selection ledger for developer:
  // 1) Mutual match with demo-member-01 (林知遥) — approved & contact unlocked
  // 2) Outgoing waiting choices to demo-member-02 (陈叙白) and demo-member-03 (周明轩)
  // 3) Incoming choice from demo-member-04 (苏清禾) — ready for live approval
  const initialChoices: Array<[string, string]> = [
    [devId, DEMO_MUTUAL_PEER_ID],
    [DEMO_MUTUAL_PEER_ID, devId],
    [devId, DEMO_WAITING_PEER_IDS[0]],
    [devId, DEMO_WAITING_PEER_IDS[1]],
    [DEMO_INCOMING_PEER_ID, devId],
  ];

  for (const [source, target] of initialChoices) {
    await db
      .prepare(
        "INSERT OR IGNORE INTO club_competition_choices(competition_id,source,target) VALUES('mcm',?,?)",
      )
      .bind(source, target)
      .run();
  }
}
