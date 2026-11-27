import { pinyin } from "pinyin-pro";
import { passwordHash, safeEqual } from "./club-auth";

const compoundSurnames = ["欧阳", "司马", "上官", "诸葛", "司徒", "夏侯", "东方", "皇甫", "尉迟", "公孙", "慕容", "令狐", "长孙", "宇文", "端木", "司空", "南宫", "独孤"];
export const normalizeStudentId = (value: unknown) =>
  typeof value === "string" ? value.normalize("NFKC").trim().toUpperCase() : "";

function accountName(realName: string) {
  if (/^\p{Script=Han}+$/u.test(realName)) {
    const surname = compoundSurnames.find((name) => realName.startsWith(name)) || realName[0];
    const given = realName.slice(surname.length);
    const options = { toneType: "none", type: "array", v: true } as const;
    return [...pinyin(given, options), ...pinyin(surname, { ...options, mode: "surname" })].join("").toLowerCase();
  }
  return realName.normalize("NFKD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}

type AccountRow = {
  id: string;
  username: string;
  real_name: string | null;
  student_id: string | null;
  salt: string;
  password_hash: string;
  must_change: number;
};

const newSalt = () => crypto.randomUUID() + crypto.randomUUID();
const timestamp = () => new Date().toISOString();
export async function provisionAccount(db: D1Database, input: { realName?: unknown; studentId?: unknown; initialPassword?: unknown }) {
  const realName = typeof input.realName === "string" ? input.realName.normalize("NFKC").trim() : "";
  const studentId = normalizeStudentId(input.studentId);
  if (!/^[\p{L}][\p{L} .·'-]{0,49}$/u.test(realName) || !/^[A-Z0-9-]{3,40}$/.test(studentId))
    throw new Error("请输入有效姓名和学号。");
  const customPassword = input.initialPassword;
  if (customPassword !== undefined && (
    typeof customPassword !== "string" || customPassword.length < 6 ||
    customPassword.length > 128 || !customPassword.trim()
  ))
    throw new Error("初始密码须为 6–128 个字符。");
  const base = accountName(realName);
  if (!/^[a-z0-9]{1,80}$/.test(base)) throw new Error("该姓名无法生成登录账号。");

  const matches = await db.prepare(
    "SELECT id, profile FROM club_members WHERE upper(trim(json_extract(profile,'$.studentId')))=? LIMIT 2",
  ).bind(studentId).all<{id: string; profile: string}>();
  if (matches.results.length > 1 || matches.results.some((row) => JSON.parse(row.profile).realName.normalize("NFKC").trim() !== realName))
    throw new Error("该学号已有成员资料，请先核对姓名和学号。");
  const id = matches.results[0]?.id ?? crypto.randomUUID();
  const legacy = await db.prepare("SELECT username,student_id FROM club_accounts WHERE id=?").bind(id).first<{ username: string; student_id: string | null }>();
  if (legacy && !legacy.student_id) {
    const attached = await db.prepare(
      "UPDATE OR IGNORE club_accounts SET real_name=?,student_id=? WHERE id=? AND student_id IS NULL",
    ).bind(realName, studentId, id).run();
    if (attached.meta.changes) return { username: legacy.username, realName, studentId, isNew: false };
  }
  const salt = newSalt();
  const initialPassword = customPassword ?? crypto.randomUUID().replaceAll("-", "");
  const digest = await passwordHash(initialPassword, salt);
  for (let suffix = 1; suffix <= 100; suffix++) {
    const username = suffix === 1 ? base : base + suffix;
    const result = await db.prepare(
      "INSERT OR IGNORE INTO club_accounts(id,username,salt,password_hash,created_at,real_name,student_id,must_change) VALUES(?,?,?,?,?,?,?,1)",
    ).bind(id, username, salt, digest, timestamp(), realName, studentId).run();
    if (result.meta.changes) return {
      username, realName, studentId, isNew: true,
      initialPassword: customPassword === undefined ? initialPassword : undefined,
    };
    const existing = await db.prepare("SELECT id FROM club_accounts WHERE student_id=? OR id=?").bind(studentId, id).first();
    if (existing) throw new Error("该学号或成员已有关联账号，请使用找回功能。");
  }
  throw new Error("同名账号过多，请联系站点管理员。");
}

export async function requestRecovery(db: D1Database, input: unknown) {
  const studentId = normalizeStudentId(input);
  if (!/^[A-Z0-9-]{3,40}$/.test(studentId)) throw new Error("请输入有效学号。");
  await db.prepare(
    "INSERT INTO club_recoveries(account_id,requested_at,resolved_at) SELECT id,?,NULL FROM club_accounts WHERE student_id=? ON CONFLICT(account_id) DO UPDATE SET requested_at=excluded.requested_at,resolved_at=NULL WHERE club_recoveries.resolved_at IS NOT NULL",
  ).bind(timestamp(), studentId).run();
}

export async function approveRecovery(db: D1Database, accountId: string, requestedAt: string) {
  const password = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const salt = newSalt();
  const digest = await passwordHash(password, salt);
  const pending = "EXISTS (SELECT 1 FROM club_recoveries WHERE account_id=? AND requested_at=? AND resolved_at IS NULL)";
  const [result] = await db.batch([
    db.prepare("UPDATE club_accounts SET salt=?,password_hash=?,must_change=1 WHERE id=? AND " + pending).bind(salt, digest, accountId, accountId, requestedAt),
    db.prepare("DELETE FROM club_sessions WHERE account_id=? AND " + pending).bind(accountId, accountId, requestedAt),
    db.prepare("UPDATE club_recoveries SET resolved_at=? WHERE account_id=? AND requested_at=? AND resolved_at IS NULL").bind(timestamp(), accountId, requestedAt),
  ]);
  if (!result.meta.changes) throw new Error("该申请已处理或已更新，请刷新列表。");
  return { temporaryPassword: password };
}

export async function checkCredentials(db: D1Database, input: { username?: unknown; password?: unknown }) {
  const username = typeof input.username === "string" ? input.username.trim().toLowerCase() : "";
  if (!/^[-a-z0-9_.@]{1,100}$/.test(username) || typeof input.password !== "string" || !input.password || input.password.length > 128)
    return null;
  const account = await db.prepare("SELECT * FROM club_accounts WHERE username=?").bind(username).first<AccountRow>();
  const computed = await passwordHash(input.password, account?.salt ?? "dummy-salt-for-unknown-user");
  if (!account || !safeEqual(computed, account.password_hash)) return null;
  return account;
}

export async function changeMemberPassword(db: D1Database, account: AccountRow, current: unknown, next: unknown) {
  if (typeof current !== "string" || current.length > 128 || typeof next !== "string" || next.length < 6 || next.length > 128 || next === current || next === "123456")
    throw new Error("新密码须为 6–128 个字符，且不能与当前密码或旧版默认密码相同。");
  if (!safeEqual(await passwordHash(current, account.salt), account.password_hash))
    throw new Error("当前密码不正确。");
  const salt = newSalt();
  const digest = await passwordHash(next, salt);
  const [updated] = await db.batch([
    db.prepare("UPDATE club_accounts SET salt=?,password_hash=?,must_change=0 WHERE id=? AND password_hash=?").bind(salt, digest, account.id, account.password_hash),
    db.prepare("DELETE FROM club_sessions WHERE account_id=? AND EXISTS(SELECT 1 FROM club_accounts WHERE id=? AND password_hash=?)").bind(account.id, account.id, digest),
  ]);
  if (!updated.meta.changes) throw new Error("密码已更新，请重新登录。");
}
