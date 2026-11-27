export const PROJECT_TRACK_IDS = ["hardware", "ai-iot", "autonomous"] as const;
export type ProjectTrackId = (typeof PROJECT_TRACK_IDS)[number];

export const PROJECT_STAGE_IDS = ["recruiting", "building", "showcase"] as const;
export type ProjectStageId = (typeof PROJECT_STAGE_IDS)[number];

export const PROJECT_ROLES = [
  "硬件与嵌入式",
  "算法与AI",
  "软件与全栈",
  "设计与产品",
  "文档与展示",
  "暂不招募",
] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export interface ProjectTrackSpec {
  id: ProjectTrackId;
  index: string;
  name: string;
  englishLabel: string;
  diagramCode: string;
  shortFocus: string;
  prismColor: string;
  headline: string;
  summary: string;
  stack: string;
  recommendedRoles: string;
  deliverable: string;
}

export const PROJECT_TRACKS: readonly ProjectTrackSpec[] = [
  {
    id: "hardware",
    index: "01",
    name: "嵌入式与智能硬件",
    englishLabel: "EMBEDDED & SENSING",
    diagramCode: "NODE / PCB / LOW-POWER",
    shortFocus: "传感节点 · 单片机 · PCB 原型",
    prismColor: "#0f5bd6",
    headline: "让物理世界里的信号，进入你的电路与代码。",
    summary:
      "围绕 ESP32、STM32、低功耗传感节点与外设驱动展开。从面包板验证、PCB 绘制到外壳装配与现场联调，交付稳定运行的硬件原型。",
    stack: "ESP32 / STM32 · C/C++ · MicroPython · KiCad · MQTT",
    recommendedRoles: "硬件与嵌入式 · 软件与全栈 · 设计与产品",
    deliverable: "传感采集节点、开源原理图与现场演示装置",
  },
  {
    id: "ai-iot",
    index: "02",
    name: "AI 与物联网应用",
    englishLabel: "EDGE AI & SYSTEMS",
    diagramCode: "VISION / ONNX / EDGE",
    shortFocus: "端侧视觉 · 轻量推理 · 端云闭环",
    prismColor: "#7c3aed",
    headline: "让算法走出屏幕，在边缘设备上产生行动。",
    summary:
      "聚焦计算机视觉部署、轻量级端侧推理与端云数据闭环。将模型压缩至边缘计算终端，联动实时看板与执行机构，在真实校园场景中验证。",
    stack: "Python · OpenCV · PyTorch / ONNX · Raspberry Pi · FastAPI",
    recommendedRoles: "算法与AI · 软件与全栈 · 硬件与嵌入式",
    deliverable: "端侧实时推理原型、监控面板与完整部署方案",
  },
  {
    id: "autonomous",
    index: "03",
    name: "学生自主项目组",
    englishLabel: "STUDENT-LED STUDIO",
    diagramCode: "STUDIO / CAD / OPEN-SOURCE",
    shortFocus: "自主命题 · 结构原型 · 跨专业小队",
    prismColor: "#10b981",
    headline: "带着自己的问题，发起一支跨专业小队。",
    summary:
      "面向校园痛点、机械结构原型与跨学科创意开放自主立项。由发起人定义节奏，在社团内招募互补队友，以学期节点推进迭代与公开展示。",
    stack: "Fusion 360 / CAD · 3D 打印 · 跨专业协作 · 开源原型",
    recommendedRoles: "设计与产品 · 硬件与嵌入式 · 文档与展示",
    deliverable: "独立演示作品、竞赛参赛方案或开源项目仓库",
  },
] as const;

export const PROJECT_WORKFLOW_STEPS = [
  {
    step: "STEP 01",
    title: "选定方向与分工",
    note: "明确项目阶段与招募角色，构想期也可以先发起立项寻找队友",
  },
  {
    step: "STEP 02",
    title: "仅公开必要信息",
    note: "项目墙只展示昵称、专业年级与简介，不暴露个人微信号或学号",
  },
  {
    step: "STEP 03",
    title: "对接小队进入实验台",
    note: "有兴趣的同学通过招新助手对接负责人，以学期节点推进真实原型",
  },
] as const;

export const PROJECT_STAGE_DESCRIPTIONS: readonly {
  id: ProjectStageId;
  index: string;
  label: string;
  note: string;
}[] = [
  {
    id: "recruiting",
    index: "01",
    label: "构想招募",
    note: "带着问题与方案雏形，寻找硬件、算法或设计搭档",
  },
  {
    id: "building",
    index: "02",
    label: "原型开发中",
    note: "已启动开发与联调，记录技术栈并开放中途加入",
  },
  {
    id: "showcase",
    index: "03",
    label: "成果展示",
    note: "沉淀已完成的可运行作品、开源图纸与复盘经验",
  },
] as const;

export const PROJECT_STAGE_LABELS: Record<ProjectStageId, string> = {
  recruiting: "构想招募",
  building: "原型开发中",
  showcase: "成果展示",
};

export const PROJECT_TRACK_LABELS: Record<ProjectTrackId, string> = {
  hardware: "嵌入式与智能硬件",
  "ai-iot": "AI 与物联网应用",
  autonomous: "学生自主项目组",
};

export interface ClubProjectItem {
  id: string;
  title: string;
  summary: string;
  track: ProjectTrackId;
  stage: ProjectStageId;
  lookingFor: ProjectRole[];
  techStack: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  authorNickname: string;
  authorMajor: string;
  authorGrade: string;
  isMine?: boolean;
  canEdit?: boolean;
}

export interface ProjectPayload {
  title: string;
  summary: string;
  track: ProjectTrackId;
  stage: ProjectStageId;
  lookingFor: ProjectRole[];
  techStack: string;
  isPublic: boolean;
}

export function normalizeTrack(value: unknown): ProjectTrackId {
  return PROJECT_TRACK_IDS.includes(value as ProjectTrackId)
    ? (value as ProjectTrackId)
    : "autonomous";
}

export function normalizeStage(value: unknown): ProjectStageId {
  return PROJECT_STAGE_IDS.includes(value as ProjectStageId)
    ? (value as ProjectStageId)
    : "recruiting";
}

export function parseLookingFor(raw: unknown): ProjectRole[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  const seen = new Set<ProjectRole>();
  for (const item of list) {
    if (typeof item === "string" && PROJECT_ROLES.includes(item as ProjectRole)) {
      seen.add(item as ProjectRole);
    }
  }
  if (seen.has("暂不招募") && seen.size > 1) {
    seen.delete("暂不招募");
  }
  return [...seen];
}

export function validateProjectPayload(input: unknown): ProjectPayload {
  if (!input || typeof input !== "object") {
    throw new Error("请填写完整的项目信息。");
  }
  const obj = input as Record<string, unknown>;
  const title = typeof obj.title === "string" ? obj.title.trim() : "";
  const summary = typeof obj.summary === "string" ? obj.summary.trim() : "";
  const techStack = typeof obj.techStack === "string" ? obj.techStack.trim() : "";

  if (!title || title.length > 100) {
    throw new Error("请填写项目名称（1–100 字）。");
  }
  if (!summary || summary.length > 1500) {
    throw new Error("请填写项目简介（1–1500 字）。");
  }
  if (techStack.length > 120) {
    throw new Error("技术栈请控制在 120 字以内。");
  }

  const track = obj.track === undefined ? "autonomous" : obj.track;
  if (!PROJECT_TRACK_IDS.includes(track as ProjectTrackId)) {
    throw new Error("请选择有效的项目方向。");
  }

  const stage = obj.stage === undefined ? "recruiting" : obj.stage;
  if (!PROJECT_STAGE_IDS.includes(stage as ProjectStageId)) {
    throw new Error("请选择有效的项目阶段。");
  }

  const lookingFor = obj.lookingFor === undefined ? [] : parseLookingFor(obj.lookingFor);
  if (
    Array.isArray(obj.lookingFor) &&
    obj.lookingFor.some((r) => typeof r !== "string" || !PROJECT_ROLES.includes(r as ProjectRole))
  ) {
    throw new Error("招募角色选项无效，请重新选择。");
  }

  const isPublic = obj.isPublic === undefined ? true : Boolean(obj.isPublic);

  return {
    title,
    summary,
    track: track as ProjectTrackId,
    stage: stage as ProjectStageId,
    lookingFor,
    techStack,
    isPublic,
  };
}

export interface ProjectFilterCriteria {
  track: "all" | ProjectTrackId;
  stage?: "all" | ProjectStageId;
  role: "all" | ProjectRole;
  scope: "all" | "mine";
  query: string;
}

export function filterProjects(
  items: readonly ClubProjectItem[],
  criteria: ProjectFilterCriteria,
): ClubProjectItem[] {
  const q = criteria.query.trim().toLowerCase();
  const stageFilter = criteria.stage ?? "all";
  return items.filter((item) => {
    if (criteria.scope === "mine" && !item.isMine) return false;
    if (criteria.track !== "all" && item.track !== criteria.track) return false;
    if (stageFilter !== "all" && item.stage !== stageFilter) return false;
    if (criteria.role !== "all" && !item.lookingFor.includes(criteria.role)) return false;
    if (q) {
      const haystack = [
        item.title,
        item.summary,
        item.techStack,
        item.authorNickname,
        item.authorMajor,
        PROJECT_TRACK_LABELS[item.track],
        PROJECT_STAGE_LABELS[item.stage],
        ...item.lookingFor,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function getTrackSpec(trackId: ProjectTrackId): ProjectTrackSpec {
  return PROJECT_TRACKS.find((t) => t.id === trackId) ?? PROJECT_TRACKS[0];
}

export interface TheaterMorphState {
  progress: number;
  topPct: number;
  leftPct: number;
  radiusPx: number;
  daylightOpacity: number;
  daylightScale: number;
  daylightShiftY: number;
  dockOpacity: number;
  stageOpacity: number;
  auraOpacity: number;
  isExpanded: boolean;
  isDarkChrome: boolean;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function computeTheaterMorphState(
  scrollY: number,
  startY = 0,
  endY = 380,
  disabled = false,
): TheaterMorphState {
  if (disabled) {
    return {
      progress: 1,
      topPct: 0,
      leftPct: 0,
      radiusPx: 0,
      daylightOpacity: 1,
      daylightScale: 1,
      daylightShiftY: 0,
      dockOpacity: 0,
      stageOpacity: 1,
      auraOpacity: 0,
      isExpanded: true,
      isDarkChrome: false,
    };
  }

  const span = Math.max(1, endY - startY);
  const raw = clamp01((scrollY - startY) / span);
  const progress =
    raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;

  const dockOpacity = clamp01(1 - progress / 0.36);
  const stageOpacity = clamp01((progress - 0.72) / 0.28);
  const auraOpacity = clamp01(1 - progress / 0.85);

  return {
    progress: Number(progress.toFixed(4)),
    topPct: Number(((1 - progress) * 56).toFixed(2)),
    leftPct: Number(((1 - progress) * 51.5).toFixed(2)),
    radiusPx: Number(((1 - progress) * 28).toFixed(2)),
    daylightOpacity: Number((1 - progress * 0.78).toFixed(3)),
    daylightScale: Number((1 - progress * 0.05).toFixed(4)),
    daylightShiftY: Number((progress * -26).toFixed(2)),
    dockOpacity: Number(dockOpacity.toFixed(3)),
    stageOpacity: Number(stageOpacity.toFixed(3)),
    auraOpacity: Number(auraOpacity.toFixed(3)),
    isExpanded: progress >= 0.55,
    isDarkChrome: progress >= 0.78,
  };
}

/**
 * Resolves the magnetic momentum snap target when the user stops scrolling mid-morph:
 * - >= 50% progress -> snap forward to full expanded main interface (endY)
 * - <  50% progress -> snap back cleanly to docked start state (startY)
 * - Already settled at/outside [startY, endY] or disabled -> null (no snap)
 */
export function resolveTheaterSnapTarget(
  scrollY: number,
  startY = 0,
  endY = 380,
  disabled = false,
): number | null {
  if (disabled || !Number.isFinite(scrollY)) return null;
  const span = Math.max(1, endY - startY);
  const settleMargin = 2;
  if (scrollY <= startY + settleMargin || scrollY >= endY - settleMargin) {
    return null;
  }
  const raw = clamp01((scrollY - startY) / span);
  return raw >= 0.5 ? endY : startY;
}

