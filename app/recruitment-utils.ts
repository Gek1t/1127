export interface RecruitmentContact {
  id: string;
  title: string;
  description: string;
  image: string;
  link: string;
}

export interface PassTiltState {
  rotateX: number;
  rotateY: number;
  glareX: number;
  glareY: number;
}

export interface RecruitmentFaqItem {
  id: string;
  question: string;
  answer: string;
  followUp: string;
}

export const RECRUITMENT_STARTERS: readonly string[] = [
  "不是物联网专业也能加入吗？",
  "零基础可以加入吗？",
  "现在还能报名吗？",
  "加入社团需要交会费吗？",
  "社团平时有哪些活动？",
];

export const RECRUITMENT_FAQ_ITEMS: readonly RecruitmentFaqItem[] = [
  {
    id: "majors",
    question: "不是物联网专业，或者完全零基础也能加入吗？",
    answer:
      "完全可以。物联网社面向西交利物浦大学太仓校区及全校同学开放，没有专业与前置技能门槛。项目组与竞赛队同样需要写代码、焊电路、建模、交互设计与文档表达的伙伴。",
    followUp: "不是物联网专业，零基础加入后通常怎么入门？",
  },
  {
    id: "activities",
    question: "社团平时有哪些动手活动和项目实践？",
    answer:
      "围绕嵌入式硬件、AI 应用与竞赛实战展开，包含机械臂组装与电路焊板工作坊、2027 美赛模型串讲与实训，以及学生自主立项组队。",
    followUp: "社团平时有哪些活动和动手工作坊？",
  },
  {
    id: "time",
    question: "平时学业比较忙，参与时间安排灵活吗？",
    answer:
      "非常灵活。社团不强制打卡坐班，你可以根据学期空余自由选择参加单场工作坊、加入一个兴趣项目组，或在目标竞赛窗口期集中冲刺。",
    followUp: "如果平时课业比较忙，加入社团的时间投入怎么安排？",
  },
  {
    id: "join",
    question: "怎么正式加入社团？需要交会费吗？",
    answer:
      "翻转上方 3D 通行证或下滑至联系区，直接添加社长微信或加入招新咨询群即可了解最新报名节奏、会费说明与近期活动排期。",
    followUp: "现在还能报名加入社团吗？会费和入会流程是怎样的？",
  },
];

/**
 * Pure cursor-to-3D-tilt mapping for the Interactive Member Pass card.
 * `relX` and `relY` are normalized in [-0.5, 0.5] relative to card center.
 */
export function computePassTilt(relX: number, relY: number, maxDeg = 12): PassTiltState {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const nx = clamp(Number.isFinite(relX) ? relX : 0, -0.5, 0.5);
  const ny = clamp(Number.isFinite(relY) ? relY : 0, -0.5, 0.5);

  const rotateY = Number((nx * maxDeg * 2).toFixed(2));
  const rotateX = Number((-ny * maxDeg * 2).toFixed(2));
  const glareX = Number(((nx + 0.5) * 100).toFixed(1));
  const glareY = Number(((ny + 0.5) * 100).toFixed(1));

  return { rotateX, rotateY, glareX, glareY };
}

/**
 * Pick the default QR contact displayed on the reverse side of the 3D Member Pass.
 * Prefers president -> group -> official -> first available contact.
 */
export function pickPassBackContact(
  contacts: RecruitmentContact[],
  preferredId?: string | null,
): RecruitmentContact | null {
  if (!contacts.length) return null;
  if (preferredId) {
    const exact = contacts.find((c) => c.id === preferredId);
    if (exact) return exact;
  }
  const priority = ["president", "group", "official", "treasury"];
  for (const id of priority) {
    const found = contacts.find((c) => c.id === id);
    if (found) return found;
  }
  return contacts[0];
}

export function contactCategoryLabel(id: string): string {
  const map: Record<string, string> = {
    president: "入会咨询 · 社长直联",
    official: "社团动态 · 官方公众号",
    treasury: "财务与会费说明",
    group: "招新交流群",
  };
  return map[id] || "官方联系方式";
}

export function contactActionLabel(id: string): string {
  if (id === "official") return "放大公众号二维码";
  if (id === "group") return "放大入群二维码";
  return "放大微信二维码";
}
