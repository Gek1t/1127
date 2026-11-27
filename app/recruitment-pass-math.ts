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
