import { passwordHash } from "../app/club-auth";
import type { Profile } from "../app/club-domain";
import type { SchemaDatabase } from "./ensure-schema";

export const DEVELOPER_ACCOUNT_ID = "dev-admin-developer";
export const DEVELOPER_USERNAME = "developer";
export const DEVELOPER_REAL_NAME = "开发者账号";
export const DEVELOPER_STUDENT_ID = "DEV0001";

export function buildDeveloperProfile(): Profile {
  return {
    nickname: "Developer",
    realName: DEVELOPER_REAL_NAME,
    studentId: DEVELOPER_STUDENT_ID,
    major: "计算机科学与技术",
    grade: "大三",
    college: "智能工程学院",
    campus: "TC",
    wechat: "iotclub_dev",
    email: "developer@iotclubtc.com",
    hours: "每周 4–8 小时",
    slots: ["工作日晚上", "周六白天", "周日白天"],
    roles: ["问题分析", "模型构建", "编程与数据处理"],
    tools: ["Python", "MATLAB", "LaTeX"],
    interests: ["工程与物联网", "数据与人工智能"],
    effort: "认真备赛",
    bio: "社团管理员测试账号，用于全功能联调与界面体验。",
    matchConsent: false,
    contactConsent: true,
    privacyConsent: true,
  };
}

function resolveInitialPassword(): string {
  const configured =
    typeof process !== "undefined" && typeof process.env?.DEV_ADMIN_PASSWORD === "string"
      ? process.env.DEV_ADMIN_PASSWORD.trim()
      : "";
  return configured.length >= 6 && configured.length <= 128 ? configured : "123456";
}

export async function ensureDeveloperAccount(db: SchemaDatabase): Promise<string> {
  const now = new Date().toISOString();
  const existing = await db
    .prepare("SELECT id FROM club_accounts WHERE username=?")
    .bind(DEVELOPER_USERNAME)
    .first<{ id: string }>();

  let accountId = existing?.id ?? DEVELOPER_ACCOUNT_ID;

  if (!existing) {
    const salt = crypto.randomUUID() + crypto.randomUUID();
    const digest = await passwordHash(resolveInitialPassword(), salt);
    await db
      .prepare(
        "INSERT OR IGNORE INTO club_accounts(id,username,salt,password_hash,created_at,real_name,student_id,must_change) VALUES(?,?,?,?,?,?,?,0)",
      )
      .bind(
        accountId,
        DEVELOPER_USERNAME,
        salt,
        digest,
        now,
        DEVELOPER_REAL_NAME,
        DEVELOPER_STUDENT_ID,
      )
      .run();

    const persisted = await db
      .prepare("SELECT id FROM club_accounts WHERE username=?")
      .bind(DEVELOPER_USERNAME)
      .first<{ id: string }>();
    if (persisted?.id) {
      accountId = persisted.id;
    }
  }

  await db
    .prepare(
      "INSERT OR IGNORE INTO club_members(id,profile,report,assessment_id,team_id,status,created_at,updated_at) VALUES(?,?,NULL,NULL,NULL,'active',?,?)",
    )
    .bind(accountId, JSON.stringify(buildDeveloperProfile()), now, now)
    .run();

  await db
    .prepare("INSERT OR IGNORE INTO club_admins(account_id,created_at) VALUES(?,?)")
    .bind(accountId, now)
    .run();

  await db
    .prepare("INSERT OR IGNORE INTO club_content_editors(account_id) VALUES(?)")
    .bind(accountId)
    .run();

  return accountId;
}
