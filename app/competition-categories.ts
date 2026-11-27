// Editorial subject tags; a cross-disciplinary competition can have several tags.
export const competitionCategories = [
  ["software", "软件与算法"], ["ai", "人工智能"], ["chips", "电子与芯片"],
  ["robotics", "机器人与智能车"], ["mechanical", "机械与智能制造"],
  ["iot", "物联网"], ["engineering", "工程实践"], ["energy", "绿色能源"],
  ["biomedical", "生物医学"], ["modeling", "数学建模"], ["innovation", "创新创业"],
  ["other", "其他竞赛"],
] as const;
export type CompetitionCategory = typeof competitionCategories[number][0];
const rules: [CompetitionCategory, RegExp][] = [
  ["software", /蓝桥|算法|CCF|ICT|算子|CPU|计算机系统|软件/i],
  ["ai", /人工智能|\bAI\b|昇腾|智能汽车|FSAC|RAICOM|CRAIC/i],
  ["chips", /电子|电气|光电|芯片|集成电路|创.{0,2}芯|EDA|CPU|嵌入式|ICT|物联网|iCAN/i],
  ["robotics", /机器人|智能汽车|方程式|巴哈|ROBOCON|RoboMaster|RAICOM|CRAIC/i],
  ["mechanical", /机械|制造|铸造|成图|三维|3D|孪生|方程式|巴哈/i],
  ["iot", /物联网|传感|MEMS|iCAN/i],
  ["engineering", /工程实践|智能制造|西门子|成图|三维|3D|方程式|巴哈/i],
  ["energy", /节能|减排|能源/i],
  ["biomedical", /医疗|医学|Innomd/i],
  ["modeling", /美赛|数学建模|\bMCM\b|\bICM\b/i],
  ["innovation", /创新创业|iCAN|集创赛/i],
];
export function competitionTags(notice: { kind?: string; title?: string; competitionInfo?: { categories?: string[] } }): CompetitionCategory[] {
  if (notice.kind !== "competition") return [];
  const saved = notice.competitionInfo?.categories;
  const allowed = new Set<string>(competitionCategories.map(([key]) => key));
  if (saved?.length) {
    const valid = [...new Set(saved)].filter(key => allowed.has(key)) as CompetitionCategory[];
    if (valid.length) return valid;
  }
  const matches = rules.filter(([, pattern]) => pattern.test(notice.title ?? "")).map(([key]) => key);
  return matches.length ? matches : ["other"];
}
export const competitionCategoryLabel = (key: string) => competitionCategories.find(([id]) => id === key)?.[1] ?? key;
