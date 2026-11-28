export interface RecruitmentContact {
  id: string;
  title: string;
  description: string;
  image: string;
  link: string;
}

export interface PassCardLighting {
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  glareX: number;
  glareY: number;
  rimAngle: number;
  glareOpacity: number;
}

const CONTACT_CATEGORY_MAP: Record<string, string> = {
  president: "入会咨询",
  official: "社团动态",
  treasury: "财务咨询",
  group: "招新交流群",
};

const CONTACT_SHORT_LABEL_MAP: Record<string, string> = {
  president: "社长微信",
  official: "公众号",
  treasury: "财务",
  group: "招新群",
};

export function getContactCategoryLabel(id: string): string {
  return CONTACT_CATEGORY_MAP[id] || "联系社团";
}

export function getContactShortLabel(contact: Pick<RecruitmentContact, "id" | "title">): string {
  return CONTACT_SHORT_LABEL_MAP[contact.id] || contact.title.slice(0, 6);
}

export function clampNormalized(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

/**
 * Computes sculptural diagonal resting angle + pointer-tracked 3D tilt,
 * specular metallic glare position, and prismatic holographic edge angle.
 * When flipped to the QR back face, straightens `rotateZ` to 0deg for clean scanning.
 */
export function computePassCardLighting(
  rawNx: number,
  rawNy: number,
  flipped: boolean,
  hovered: boolean,
): PassCardLighting {
  const nx = hovered ? clampNormalized(rawNx) : 0;
  const ny = hovered ? clampNormalized(rawNy) : 0;

  // Glare hotspot in percentages (0..100)
  const glareX = Math.round((nx * 0.5 + 0.5) * 100);
  const glareY = Math.round((ny * 0.5 + 0.5) * 100);

  // Holographic edge sweep angle reacts dynamically to cursor vector
  const rimAngle = hovered
    ? Math.round((Math.atan2(ny, nx) * 180) / Math.PI + 145)
    : 132;

  if (flipped) {
    return {
      rotateX: Number((-ny * 5).toFixed(2)),
      rotateY: Number((180 + nx * 6).toFixed(2)),
      rotateZ: 0,
      glareX,
      glareY,
      rimAngle,
      glareOpacity: hovered ? 0.32 : 0.14,
    };
  }

  // Sleek, full-bodied isometric floating pose (balanced diagonal rise + gentle studio pitch)
  const baseRotateX = 24;
  const baseRotateY = -10;
  const baseRotateZ = -22;

  return {
    rotateX: Number((baseRotateX - ny * 7.5).toFixed(2)),
    rotateY: Number((baseRotateY + nx * 9.5).toFixed(2)),
    rotateZ: Number((baseRotateZ + nx * 1.5).toFixed(2)),
    glareX,
    glareY,
    rimAngle,
    glareOpacity: hovered ? 0.52 : 0.2,
  };
}

/**
 * Picks the active QR contact shown on the back of the 3D Member Pass.
 * Defaults to the recruitment group if available, otherwise club president, then first item.
 */
export function selectPrimaryPassContact(
  contacts: RecruitmentContact[],
  selectedId?: string | null,
): RecruitmentContact | null {
  if (!contacts.length) return null;
  if (selectedId) {
    const exact = contacts.find((c) => c.id === selectedId);
    if (exact) return exact;
  }
  return (
    contacts.find((c) => c.id === "group") ??
    contacts.find((c) => c.id === "president") ??
    contacts[0]
  );
}

export const PASS_FLIP_DURATION_MS = 720;
export const PASS_HOVER_TRANSITION_MS = 140;

export interface PassFaceInteractionState {
  frontInteractive: boolean;
  backInteractive: boolean;
  transitionMs: number;
}

/**
 * Determines which 3D face accepts pointer/keyboard input and whether
 * the card should use the snappy hover-tilt curve or the smooth flip curve.
 */
export function getPassFaceInteractionState(
  flipped: boolean,
  hovered: boolean,
  flipping: boolean,
): PassFaceInteractionState {
  return {
    frontInteractive: !flipped,
    backInteractive: flipped,
    transitionMs: hovered && !flipping ? PASS_HOVER_TRANSITION_MS : PASS_FLIP_DURATION_MS,
  };
}

/**
 * Returns +1 when switching to a tab to the right, -1 when switching to the left.
 */
export function getPassContactSwitchDirection(
  contacts: Pick<RecruitmentContact, "id">[],
  prevId: string | null | undefined,
  nextId: string,
): 1 | -1 {
  const visible = contacts.slice(0, 4);
  const prevIdx = prevId ? visible.findIndex((c) => c.id === prevId) : -1;
  const nextIdx = visible.findIndex((c) => c.id === nextId);
  if (prevIdx === -1 || nextIdx === -1 || nextIdx === prevIdx) return 1;
  return nextIdx > prevIdx ? 1 : -1;
}

export type ContactFanAccent = "cobalt" | "emerald" | "prism" | "ink";

export interface ContactFanTransform {
  offset: number;
  translateX: number;
  translateY: number;
  rotateZ: number;
  scale: number;
  opacity: number;
  zIndex: number;
  isActive: boolean;
}

const CONTACT_ACCENT_MAP: Record<string, ContactFanAccent> = {
  president: "cobalt",
  official: "emerald",
  treasury: "prism",
  group: "ink",
};

export function getContactFanAccent(id: string): ContactFanAccent {
  return CONTACT_ACCENT_MAP[id] ?? "cobalt";
}

export function stepFanIndex(current: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  return (((current + delta) % total) + total) % total;
}

/**
 * Computes cyclic 3D kinetic fan coordinates for the Official Contacts card deck.
 * Mirrors the Events Hub 3D fan aesthetic with clean spatial separation for 1..N contacts.
 */
export function computeContactFanTransform(
  index: number,
  activeIndex: number,
  total: number,
): ContactFanTransform {
  if (total <= 1) {
    return {
      offset: 0,
      translateX: 0,
      translateY: 0,
      rotateZ: 0,
      scale: 1,
      opacity: 1,
      zIndex: 5,
      isActive: true,
    };
  }

  let offset = index - activeIndex;
  const half = Math.floor(total / 2);
  if (offset > half) offset -= total;
  if (offset < -half) offset += total;
  // For even counts (e.g. 4), prefer +2 over -2 so the deck fans naturally with 1 left, 1 center, 2 right
  if (total % 2 === 0 && offset === -half) {
    offset = half;
  }

  if (offset === 0) {
    return {
      offset: 0,
      translateX: 0,
      translateY: 0,
      rotateZ: 0,
      scale: 1.02,
      opacity: 1,
      zIndex: 5,
      isActive: true,
    };
  }

  const abs = Math.abs(offset);
  const sign = offset > 0 ? 1 : -1;

  if (abs === 1) {
    return {
      offset,
      translateX: sign * 282,
      translateY: 18,
      rotateZ: sign * 6.5,
      scale: 0.91,
      opacity: 0.78,
      zIndex: 3,
      isActive: false,
    };
  }

  if (abs === 2) {
    return {
      offset,
      translateX: sign * 498,
      translateY: 46,
      rotateZ: sign * 12,
      scale: 0.83,
      opacity: 0.5,
      zIndex: 2,
      isActive: false,
    };
  }

  return {
    offset,
    translateX: sign * 560,
    translateY: 64,
    rotateZ: sign * 15,
    scale: 0.76,
    opacity: 0,
    zIndex: 1,
    isActive: false,
  };
}
