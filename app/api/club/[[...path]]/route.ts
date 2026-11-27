import { competitionMetadata } from "../../../competition-catalog-server";
import { splitKnowledgeFile } from "../../../recruitment-knowledge-file";
import { answerRecruitmentQuestion, validateBotMessages } from "../../../recruitment-bot-server";
import { competitionMatching, rankCompetitionCandidates } from "../../../competition-matching";
import { env } from "cloudflare:workers";
import { ensureSchema } from "../../../../lib/ensure-schema";
import { requestClient } from "../../../../lib/request-client";
import {
  buildClearCookie,
  buildSessionCookie,
  isAccountAdmin,
  isOriginAllowed,
} from "../../../../lib/request-security";
import { approveRecovery, changeMemberPassword, checkCredentials, normalizeStudentId, provisionAccount, requestRecovery } from "../../../club-account-store";
import {
  normalizeStage,
  normalizeTrack,
  parseLookingFor,
  validateProjectPayload,
} from "../../../project-catalog";
import defaultBank from "../../../../question-bank.json";
import questionArt from "../../../../question-art.json";
import {
  dimensions,
  dimensionNames,
  validateProfile,
  validateBank,
  publicQuestion,
  questionsPerCategory,
  createReport,
  rankCandidates,
  Profile,
  BankQuestion,
  formatContact,
} from "../../../club-domain";
export const dynamic = "force-dynamic";
const hash = async (s: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
  )
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
const cookie = (r: Request, n: string) =>
  r.headers
    .get("cookie")
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(n + "="))
    ?.slice(n.length + 1) || "";
function json(d: any, status = 200, headers: Record<string, string> = {}, cookies: string[] = []) {
  const h = new Headers({ "Cache-Control": "no-store", ...headers });
  for (const c of cookies) h.append("Set-Cookie", c);
  return Response.json(d, { status, headers: h });
}
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
async function handle(req: Request) {
  const db = env.DB!;
  const u = new URL(req.url),
    p = u.pathname.split("/").filter(Boolean).slice(2),
    method = req.method;
  try {
    if (!db) return json({ error: "数据库尚未配置" }, 503);
    await ensureSchema(db);
    if (method !== "GET" && !isOriginAllowed(req, u))
      return json({ error: "请求来源无效" }, 403);
    const body = async (limit = 150000) => {
      const raw = await req.text();
      if (raw.length > limit) throw Error("请求内容过大");
      return JSON.parse(raw);
    };
    if (p[0] === "recruitment-bot") {
      const settings = env as any;
      if (method === "GET") return json({
        contacts: (await db.prepare("SELECT * FROM club_recruitment_contacts ORDER BY CASE id WHEN 'president' THEN 1 WHEN 'official' THEN 2 WHEN 'treasury' THEN 3 ELSE 4 END").all()).results,
        ready: !!settings.DASHSCOPE_API_KEY && !!settings.QWEN_BASE_URL,
        questions: ["什么人可以加入？", "会费是多少？", "什么时候可以入会？", "社团有哪些方向？", "网站能做什么？"],
      });
      if (method === "POST") {
        const input = await body(20000);
        const messages = validateBotMessages(input.messages);
        if (input.consent !== true) return json({ error: "请先同意将本轮对话发送至千问处理" }, 400);
        const key = await hash("recruitment-bot:" + requestClient(req, env.RENDER_RUNTIME));
        const stamp = Date.now();
        const attempt = await db.prepare(
          "INSERT INTO attempts(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset<? THEN 1 ELSE count+1 END,reset=CASE WHEN reset<? THEN excluded.reset ELSE reset END RETURNING count",
        ).bind(key, stamp + 60000, stamp, stamp).first<{ count: number }>();
        if (attempt && attempt.count > 10) return json({ error: "提问较频繁，请一分钟后再试" }, 429, { "Retry-After": "60" });
        const knowledge = await db.prepare(
          "SELECT id,title,content FROM club_recruitment_knowledge WHERE published=1 ORDER BY updated_at DESC,id LIMIT 200",
        ).all<{ id: string; title: string; content: string }>();
        const activities = await db.prepare(
          "SELECT id,title,content,event_at,location,kind FROM club_notices WHERE status='published' AND kind!='competition' ORDER BY created_at DESC LIMIT 200",
        ).all<{ id: string; title: string; content: string; event_at: string | null; location: string | null; kind: string }>();
        const activityKnowledge = activities.results.flatMap(activity => {
          const title = "官网已发布通知：" + activity.title;
          const text = [activity.event_at ? "活动时间：" + activity.event_at : "", activity.location ? "地点：" + activity.location : "", activity.content].filter(Boolean).join("\n");
          return splitKnowledgeFile("activity.txt", text.slice(0, 180000)).map((chunk, index) => ({
            id: "activity:" + activity.id + ":" + index, title, content: chunk.content,
          }));
        });
        return json(await answerRecruitmentQuestion(messages, [...knowledge.results, ...activityKnowledge], settings));
      }
      return json({ error: "不支持此操作" }, 405);
    }
    // Member credentials are the default on both hosted and standalone deployments.
    const passwordMode = (env as any).MEMBER_AUTH_MODE !== "chatgpt";
    let passwordAccount: Parameters<typeof changeMemberPassword>[1] | null = null;
    let memberId = passwordMode
      ? null
      : req.headers.get("oai-authenticated-user-id");
    if (passwordMode) {
      const token = cookie(req, "iot_member");
      const login = token
        ? await db
            .prepare(
              "SELECT a.* FROM club_sessions s JOIN club_accounts a ON a.id=s.account_id WHERE s.token=? AND s.expires>?",
            )
            .bind(await hash(token), Date.now())
            .first<Parameters<typeof changeMemberPassword>[1]>()
        : null;
      passwordAccount = login;
      memberId = login?.id || null;
    }
    if (!passwordMode && (env as any).IDENTITY_PROXY_SECRET) {
      if (
        req.headers.get("x-identity-proxy-secret") !==
        (env as any).IDENTITY_PROXY_SECRET
      )
        memberId = null;
    }
    const session = cookie(req, "formora_session");
    const sessionAdmin = session
      ? await db
          .prepare("SELECT token FROM sessions WHERE token=? AND expires>?")
          .bind(await hash(session), Date.now())
          .first()
      : null;
    const accountAdmin = await isAccountAdmin(db, passwordAccount?.id);
    const admin = !!(sessionAdmin || accountAdmin);
    const contentEditor = passwordAccount && await db.prepare(
      "SELECT account_id FROM club_content_editors WHERE account_id=?",
    ).bind(passwordAccount.id).first();
    const member: any = memberId
      ? await db
          .prepare(
            "SELECT m.id,m.profile,m.report,m.assessment_id,m.status,m.created_at,m.updated_at,r.team_id FROM club_members m LEFT JOIN club_roster r ON r.member_id=m.id WHERE m.id=?",
          )
          .bind(memberId)
          .first()
      : null;
    const enrolled = async (id: string | null) => !!id && !!await db.prepare(
      "SELECT member_id FROM club_mcm_enrollment WHERE member_id=?",
    ).bind(id).first();
    const matchingProgress = async () => {
      const count = await db.prepare(
        "SELECT COUNT(*) AS total FROM club_members m WHERE m.status='active' AND m.report IS NOT NULL AND EXISTS(SELECT 1 FROM club_runs r WHERE r.id=m.assessment_id AND r.member_id=m.id AND r.status='completed') AND EXISTS(SELECT 1 FROM submissions s WHERE s.member_id=m.id)",
      ).first<{ total: number }>();
      const completed = count?.total ?? 0;
      return { completed, required: 10, open: completed >= 10 };
    };
    const matchingMessage = (progress: Awaited<ReturnType<typeof matchingProgress>>) =>
      `已有 ${progress.completed}/${progress.required} 人完成问卷和答题。满 10 人后开放互选，请登录后填写问卷。`;
    const requireMatchingOpen = async () => {
      const progress = await matchingProgress();
      if (!progress.open) throw Error(matchingMessage(progress));
    };
    const requireMember = () => {
      if (!memberId) throw Error("AUTH_REQUIRED");
      if (!member || member.status !== "active")
        throw Error("请先完成信息登记，或联系主办方确认账号状态");
    };
    const runPrefix = "run-reasoning-v3-";
    const activeRun = () => db.prepare(
      "SELECT id,snapshot,created_at FROM club_runs WHERE member_id=? AND status='active' AND id LIKE ? ORDER BY created_at DESC LIMIT 1",
    ).bind(memberId, runPrefix + "%").first<{ id: string; snapshot: string; created_at: string }>();
    const runResponse = (run: NonNullable<Awaited<ReturnType<typeof activeRun>>>) => json({
      id: run.id,
      questions: (JSON.parse(run.snapshot) as BankQuestion[]).map(publicQuestion),
      startedAt: run.created_at,
    });
    async function bank() {
      const overrides = await db.prepare("SELECT * FROM club_questions").all();
      const map = new Map<string, any>(
        (defaultBank as BankQuestion[]).map((q) => [
          q.id,
          { ...q, enabled: true },
        ]),
      );
      for (const r of overrides.results as any[]) {
        if (map.has(r.id)) {
          map.set(r.id, { ...JSON.parse(r.content), enabled: !!r.enabled });
        }
      }
      return [...map.values()];
    }
    const audit = (action: string, detail: any) =>
      db
        .prepare(
          "INSERT INTO club_audit(id,action,detail,created_at) VALUES(?,?,?,?)",
        )
        .bind(uid(), action, JSON.stringify(detail), now());

    if (p[0] === "account") {
      if (!passwordMode) return json({ error: "此站点使用 ChatGPT 登录" }, 400);
      const clearMemberCookies = [
        buildClearCookie("iot_member", req, u),
        buildClearCookie("formora_session", req, u),
      ];
      if (method === "DELETE") {
        const token = cookie(req, "iot_member");
        if (token) await db.prepare("DELETE FROM club_sessions WHERE token=?").bind(await hash(token)).run();
        if (session) await db.prepare("DELETE FROM sessions WHERE token=?").bind(await hash(session)).run();
        return json({ ok: true }, 200, {}, clearMemberCookies);
      }
      if (method !== "POST" || !["login", "recover", "lookup", "change-password"].includes(p[1]))
        return json({ error: "接口不存在" }, 404);
      const key = await hash("member:" + p[1] + ":" + requestClient(req, env.RENDER_RUNTIME));
      const time = Date.now();
      const attempt = await db.prepare(
        "INSERT INTO attempts(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset<? THEN 1 ELSE count+1 END,reset=CASE WHEN reset<? THEN excluded.reset ELSE reset END RETURNING count",
      ).bind(key, time + 900000, time, time).first<{count: number}>();
      if (attempt && attempt.count > 20)
        return json({ error: "尝试过于频繁，请 15 分钟后重试" }, 429);
      const b = await body();
      if (p[1] === "recover") {
        await requestRecovery(db, b.studentId);
        return json({ ok: true });
      }
      if (p[1] === "lookup") {
        const studentId = normalizeStudentId(b.studentId);
        if (!/^[A-Z0-9-]{3,40}$/.test(studentId))
          return json({ error: "请输入有效学号。" }, 400);
        const account = await db.prepare("SELECT username FROM club_accounts WHERE student_id=?")
          .bind(studentId).first<{ username: string }>();
        return account ? json({ username: account.username }) : json({ error: "未找到对应账号，请检查学号。" }, 404);
      }
      if (p[1] === "change-password") {
        if (!passwordAccount) return json({ error: "请先登录。" }, 401);
        await changeMemberPassword(db, passwordAccount, b.currentPassword, b.newPassword);
        return json({ ok: true }, 200, {}, clearMemberCookies);
      }
      const account = await checkCredentials(db, b);
      if (!account) return json({ error: "账号或密码不正确。" }, 401);
      const token = uid() + uid();
      const result = await db.prepare(
        "INSERT INTO club_sessions(token,account_id,expires) SELECT ?,id,? FROM club_accounts WHERE id=? AND password_hash=?",
      ).bind(await hash(token), time + 604800000, account.id, account.password_hash).run();
      if (!result.meta.changes) return json({ error: "密码已更新，请重新登录。" }, 409);
      const cookies = [buildSessionCookie("iot_member", token, 604800, req, u)];
      const grantedAdmin = await isAccountAdmin(db, account.id);
      if (grantedAdmin) {
        const adminToken = uid() + uid();
        await db.batch([
          db.prepare("DELETE FROM sessions WHERE expires<?").bind(time),
          db.prepare("INSERT INTO sessions(token,expires) VALUES(?,?)").bind(await hash(adminToken), time + 28800000),
        ]);
        cookies.push(buildSessionCookie("formora_session", adminToken, 28800, req, u));
      }
      return json({ ok: true, mustChange: false, isAdmin: grantedAdmin }, 200, {}, cookies);
    }
    if (p[0] === "public" && method === "GET") {
      const notices = await db
        .prepare(
          "SELECT n.*, (SELECT COUNT(*) FROM club_attendance WHERE notice_id=n.id) AS participants FROM club_notices n WHERE status='published' AND (n.kind!='competition' OR ?=1) ORDER BY created_at DESC LIMIT 100",
        )
        .bind(memberId || admin ? 1 : 0)
        .all();
      return json({ notices: notices.results.map((n: any) => n.kind === "competition" ? { ...n, competitionInfo: competitionMetadata(n) } : n) });
    }
    if (p[0] === "me" && method === "GET") {
      if (!memberId)
        return json({
          authenticated: false,
          authMode: passwordMode ? "password" : "chatgpt",
          profile: null,
          report: null,
          team: null,
          events: [],
        });
      let team: any = null;
      if (member?.team_id) {
        team = await db
          .prepare("SELECT * FROM club_teams WHERE id=?")
          .bind(member.team_id)
          .first();
        if (team) {
          const ids = JSON.parse(team.members);
          const rows = await db
            .prepare(
              "SELECT id,profile FROM club_members WHERE id IN (" +
                ids.map(() => "?").join(",") +
                ")",
            )
            .bind(...ids)
            .all();
          team = {
            ...team,
            members: rows.results.map((r: any) => {
              const q = JSON.parse(r.profile);
              return {
                id: r.id,
                nickname: q.nickname,
                major: q.major,
                grade: q.grade,
                roles: q.roles,
              };
            }),
            confirmations: JSON.parse(team.confirmations),
          };
        }
      }
      const attended = member
        ? await db
            .prepare("SELECT notice_id FROM club_attendance WHERE member_id=?")
            .bind(memberId)
            .all()
        : { results: [] };
      return json({
        authenticated: true,
        authMode: passwordMode ? "password" : "chatgpt",
        memberId,
        isAdmin: admin,
        contentEditor: !!contentEditor,
        mcmEnrolled: await enrolled(memberId),
        identity: passwordAccount?.student_id ? { realName: passwordAccount.real_name, studentId: passwordAccount.student_id } : null,
        profile: member ? JSON.parse(member.profile, (key, value) => key === "teamStatus" ? undefined : value) : null,
        report: member?.report ? JSON.parse(member.report) : null,
        team,
        events: attended.results.map((r: any) => r.notice_id),
        status: member?.status || "new",
      });
    }
    if (p[0] === "profile" && method === "PUT") {
      if (!memberId) throw Error("AUTH_REQUIRED");
      const b = await body();
      if (passwordAccount?.student_id && (normalizeStudentId(b.studentId) !== passwordAccount.student_id || b.realName !== passwordAccount.real_name))
        return json({ error: "姓名和学号由管理员登记，请联系管理员修改。" }, 403);
      delete b.teamStatus;
      validateProfile(b);
      if (member?.status === "archived")
        return json({ error: "资料已归档，请联系主办方恢复" }, 403);
      // Assessed members retain their report; edits update only self-reported preferences.
      await db
        .prepare(
          "INSERT INTO club_members(id,profile,created_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET profile=excluded.profile,updated_at=excluded.updated_at",
        )
        .bind(memberId, JSON.stringify(b), now(), now())
        .run();
      return json({ ok: true });
    }
    if (p[0] === "assessment") {
      if (method === "GET" && p[1] === "art") {
        const illustrations = questionArt as Record<string, Record<string, string>>;
        const encoded = Object.hasOwn(illustrations, p[2]) && Object.hasOwn(illustrations[p[2]], p[3])
          ? illustrations[p[2]][p[3]]
          : null;
        if (!encoded || p.length !== 4) return json({ error: "题图不存在" }, 404);
        if (!admin) {
          requireMember();
          const run = await activeRun();
          if (!run || !(JSON.parse(run.snapshot) as BankQuestion[]).some((q) => q.id === p[2]))
            return json({ error: "题图不存在" }, 404);
        }
        return new Response(Uint8Array.from(atob(encoded), (byte) => byte.charCodeAt(0)), {
          headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" },
        });
      }
      requireMember();
      if (method === "GET" && p.length === 1) {
        if (member.report)
          return json({ completed: true, report: JSON.parse(member.report) });
        const existing = await activeRun();
        return existing ? runResponse(existing) : json({ ready: true });
      }
      if (method === "POST" && p[1] === "start") {
        if (member.report)
          return json({ error: "你已完成本轮测评，如需处理异常请联系主办方" }, 409);
        const existing = await activeRun();
        if (existing) return runResponse(existing);
        const runId = runPrefix + (await hash(memberId + ":" + member.updated_at));
        const all = await bank();
        const selected = dimensions.flatMap((d) => {
          const pool = all.filter((q) => q.dimension === d && q.enabled);
          if (pool.length < questionsPerCategory)
            throw Error("有题型的启用题目不足，请联系主办方");
          return Array.from({ length: questionsPerCategory }, () => {
            const draw = crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
            return pool.splice(Math.floor(draw * pool.length), 1)[0];
          });
        });
        await db.prepare(
          `INSERT OR IGNORE INTO club_runs(id,member_id,snapshot,created_at)
           SELECT ?,?,?,? WHERE EXISTS(
             SELECT 1 FROM club_members WHERE id=? AND updated_at=? AND report IS NULL AND status='active'
           ) AND NOT EXISTS(
             SELECT 1 FROM club_runs WHERE member_id=? AND status='active' AND id LIKE ?
           )`,
        ).bind(runId, memberId, JSON.stringify(selected), now(), memberId, member.updated_at, memberId, runPrefix + "%").run();
        const run = await activeRun();
        return run ? runResponse(run) : json({ error: "测评状态已变化，请刷新后重试" }, 409);
      }
      if (method === "POST" && p[1] === "visibility") {
        const { id, eventId, durationMs } = await body();
        if (typeof id !== "string" || !id.startsWith(runPrefix) || id.length !== runPrefix.length + 64 ||
            typeof eventId !== "string" || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(eventId) ||
            (durationMs !== null && (!Number.isInteger(durationMs) || durationMs < 0 || durationMs > 86_400_000)))
          return json({ error: "切出记录无效" }, 400);
        await db.prepare(
          `INSERT INTO club_visibility(run_id,event_id,duration_ms)
           SELECT r.id,?,? FROM club_runs r
           WHERE r.id=? AND r.member_id=? AND r.status='active' AND (
             EXISTS(SELECT 1 FROM club_visibility WHERE run_id=r.id AND event_id=?)
             OR (SELECT COUNT(*) FROM club_visibility WHERE run_id=r.id)<200
           )
           ON CONFLICT(run_id,event_id) DO UPDATE SET
             duration_ms=COALESCE(club_visibility.duration_ms,excluded.duration_ms)`,
        ).bind(eventId, durationMs, id, memberId, eventId).run();
        return json({ ok: true });
      }
      if (method === "POST" && p[1] === "submit") {
        const b = await body();
        const run: any = await db
          .prepare(
            "SELECT * FROM club_runs WHERE id=? AND member_id=? AND status='active'",
          )
          .bind(b.id || "", memberId)
          .first();
        if (run && !run.id.startsWith(runPrefix) && !member.report)
          return json({ error: "题目已更新，请关闭窗口并重新开始测评。" }, 409);
        if (!run || member.report)
          return json({ error: "测评已提交或记录无效" }, 409);
        const qs: BankQuestion[] = JSON.parse(run.snapshot);
        const a = b.answers;
        if (
          !a ||
          Array.isArray(a) ||
          typeof a !== "object" ||
          Object.keys(a).length !== qs.length ||
          Object.keys(a).some((k) => !qs.some((q) => q.id === k)) ||
          qs.some(
            (q) => !Number.isInteger(a[q.id]) || a[q.id] < 0 || a[q.id] > 3,
          )
        )
          throw Error("请完成本轮全部选择题");
        const report = createReport(qs, a, JSON.parse(member.profile));
        const analysis = qs.map((q) => ({
          id: q.id,
          dimension: q.dimension,
          correct: q.correct,
          answer: a[q.id],
          matched: a[q.id] === q.correct,
          explanation: q.explanation,
        }));
        const result = await db.batch([
          db
            .prepare(
              "UPDATE club_runs SET answers=?,analysis=?,completed_at=?,status='completed' WHERE id=? AND member_id=? AND status='active'",
            )
            .bind(
              JSON.stringify(a),
              JSON.stringify(analysis),
              now(),
              run.id,
              memberId,
            ),
          db
            .prepare(
              "UPDATE club_members SET report=?,assessment_id=? WHERE id=? AND report IS NULL AND EXISTS(SELECT 1 FROM club_runs WHERE id=? AND status='completed')",
            )
            .bind(JSON.stringify(report), run.id, memberId, run.id),
        ]);
        if (!result[0].meta.changes)
          return json({ error: "该测评已提交" }, 409);
        return json({ report });
      }
    }
    if (["competition-matching", "mcm-enrollment", "candidates", "choice", "connections",
      "team", "attendance"].includes(p[0])) {
      if (!memberId) return json({ error: "请先登录成员账号" }, 401);
      if (member && member.status !== "active")
        return json({ error: "当前成员账号不可使用该功能" }, 403);
      if (!member?.report)
        return json({ error: "请先完成逻辑测评，再使用成员功能", code: "ASSESSMENT_REQUIRED" }, 403);
    }
    if (p[0] === "competition-matching" && (method === "GET" || method === "POST")) {
      if (!memberId) return json({ error: "请先登录成员账号" }, 401);
      return json(await competitionMatching(db, memberId, p[1] || "", method, body));
    }
    if (p[0] === "mcm-enrollment" && method === "POST") {
      requireMember();
      const b = await body();
      if (typeof b.join !== "boolean") throw Error("请选择是否参加美赛组队");
      if (member.team_id) throw Error("已有平台队伍，请先联系主办方调整");
      if (b.join) {
        if (!JSON.parse(member.profile).matchConsent) throw Error("请先在资料中同意参与匹配");
        await db.prepare("INSERT OR IGNORE INTO club_mcm_enrollment(member_id) VALUES(?)").bind(memberId).run();
      } else {
        await db.prepare("DELETE FROM club_mcm_enrollment WHERE member_id=?").bind(memberId).run();
      }
      return json({ ok: true });
    }
    if (p[0] === "candidates" && method === "GET") {
      requireMember();
      const progress = await matchingProgress();
      if (!progress.open) return json({ candidates: [], message: matchingMessage(progress) });
      const profile: Profile = JSON.parse(member.profile);
      if (!(await enrolled(memberId)) || !profile.matchConsent || !member.report ||
          member.team_id) {
        return json({ candidates: [], message: "请主动报名美赛组队并完成测评后查看推荐。" });
      }
      const rows = await db.prepare(
        "SELECT m.id,m.profile,m.report,m.status,r.team_id FROM club_members m JOIN club_mcm_enrollment e ON e.member_id=m.id LEFT JOIN club_roster r ON r.member_id=m.id WHERE m.status='active' AND m.id<>?",
      ).bind(memberId).all();
      const choices = await db.prepare(
        "SELECT source,target,choice FROM club_choices WHERE source=? OR target=? OR (choice='interested' AND source IN (SELECT target FROM club_choices WHERE source=? AND choice='interested' AND target IN (SELECT member_id FROM club_mcm_enrollment)))",
      ).bind(memberId, memberId, memberId).all();
      const ranked = rankCandidates(member, rows.results, choices.results, rows.results.length);
      const pending = JSON.stringify(ranked.map((card: any) => card.id));
      await db.prepare(
        `WITH next AS (
           SELECT value, ROW_NUMBER() OVER (ORDER BY key) AS offset FROM json_each(?)
           WHERE NOT EXISTS (SELECT 1 FROM club_candidate_slots WHERE member_id=? AND candidate_id=value)
         ), used AS (SELECT COUNT(*) AS count FROM club_candidate_slots WHERE member_id=?)
         INSERT OR IGNORE INTO club_candidate_slots(member_id,candidate_id,slot)
         SELECT ?,value,offset+count FROM next,used WHERE offset+count<=4`,
      ).bind(pending, memberId, memberId, memberId).run();
      const saved = await db.prepare(
        "SELECT candidate_id FROM club_candidate_slots WHERE member_id=? ORDER BY slot",
      ).bind(memberId).all();
      return json({ candidates: saved.results.map((row: any) =>
        ranked.find((card: any) => card.id === row.candidate_id),
      ).filter(Boolean) });
    }
    if (p[0] === "choice" && method === "POST") {
      requireMember();
      await requireMatchingOpen();
      const b = await body();
      if (
        !["interested", "learn", "pass"].includes(b.choice) ||
        typeof b.target !== "string" ||
        b.target === memberId
      )
        throw Error("选择无效");
      const other: any = await db
        .prepare(
          "SELECT m.id,m.profile,m.report,m.assessment_id,m.status,m.created_at,m.updated_at,r.team_id FROM club_members m LEFT JOIN club_roster r ON r.member_id=m.id WHERE m.id=?",
        )
        .bind(b.target)
        .first();
      if (
        !(await enrolled(memberId)) || !(await enrolled(b.target)) ||
        !other ||
        other.status !== "active" ||
        !other.report ||
        ((other.team_id || member.team_id) &&
          other.team_id !== member.team_id) ||
        !member.report ||
        !JSON.parse(member.profile).matchConsent ||
        !JSON.parse(other.profile).matchConsent
      )
        return json({ error: "当前无法选择该成员，请刷新推荐" }, 409);
      await db
        .prepare(
          "INSERT INTO club_choices(id,source,target,choice,created_at) VALUES(?,?,?,?,?) ON CONFLICT(source,target) DO UPDATE SET choice=excluded.choice,created_at=excluded.created_at",
        )
        .bind(uid(), memberId, b.target, b.choice, now())
        .run();
      return json({ ok: true });
    }
    if (p[0] === "connections" && method === "GET") {
      requireMember();
      if (!(await matchingProgress()).open || !(await enrolled(memberId))) return json([]);
      const rows = await db
        .prepare(
          "SELECT m.* FROM club_members m JOIN club_choices a ON a.target=m.id AND a.source=? AND a.choice='interested' JOIN club_choices b ON b.source=m.id AND b.target=? AND b.choice='interested' WHERE m.status='active' AND m.id IN (SELECT member_id FROM club_mcm_enrollment)",
        )
        .bind(memberId, memberId)
        .all();
      const mine = JSON.parse(member.profile);
      return json(
        rows.results.map((r: any) => {
          const q = JSON.parse(r.profile);
          return {
            id: r.id,
            nickname: q.nickname,
            major: q.major,
            grade: q.grade,
            contact:
              mine.contactConsent &&
              q.contactConsent &&
              mine.matchConsent &&
              q.matchConsent
                ? formatContact(q)
                : null,
            roles: q.roles,
          };
        }),
      );
    }
    if (p[0] === "team" && p[1] === "propose" && method === "POST") {
      requireMember();
      await requireMatchingOpen();
      const b = await body();
      const ids = [memberId, ...(Array.isArray(b.members) ? b.members : [])];
      if (ids.length !== 3 || new Set(ids).size !== 3)
        throw Error("美赛队伍需由三名不同成员组成");
      if (!(await Promise.all(ids.map(enrolled))).every(Boolean)) throw Error("三位成员均须主动报名美赛组队");
      const rows = await db
        .prepare(
          "SELECT id,profile,status,report FROM club_members WHERE id IN (?,?,?)",
        )
        .bind(...ids)
        .all();
      if (
        rows.results.length !== 3 ||
        rows.results.some(
          (r: any) =>
            r.status !== "active" ||
            !r.report ||
            !JSON.parse(r.profile).matchConsent,
        )
      )
        throw Error("请先完成登记、测评与匹配意愿设置");
      const pairs = await db
        .prepare(
          "SELECT source,target FROM club_choices WHERE choice='interested' AND source IN (?,?,?) AND target IN (?,?,?)",
        )
        .bind(...ids, ...ids)
        .all();
      if (pairs.results.length !== 6)
        throw Error("三位成员需要先两两互选“感兴趣”，才能发起队伍");
      const id = uid();
      const name =
        typeof b.name === "string" && b.name.trim()
          ? b.name.trim().slice(0, 50)
          : "我的美赛小队";
      try {
        await db.batch([
          db
            .prepare(
              "INSERT INTO club_teams(id,name,members,confirmations,status,note,created_at) VALUES(?,?,?,'[]','proposed','',?)",
            )
            .bind(id, name, JSON.stringify(ids), now()),
          ...ids.map((m) =>
            db
              .prepare("INSERT INTO club_roster(member_id,team_id) VALUES(?,?)")
              .bind(m, id),
          ),
        ]);
      } catch (e) {
        if (String(e).includes("UNIQUE"))
          return json(
            { error: "有成员已加入其他待确认或已确认队伍，请刷新" },
            409,
          );
        throw e;
      }
      return json({ id });
    }
    if (p[0] === "team" && p[1] === "confirm" && method === "POST") {
      requireMember();
      if (!member.team_id) throw Error("你暂无待确认队伍");
      const b = await body();
      if (typeof b.accept !== "boolean") throw Error("请选择是否接受队伍");
      if (b.accept === false) {
        await db.batch([
          db
            .prepare(
              "UPDATE club_teams SET status='declined',note='有成员暂不接受该队伍' WHERE id=? AND status='proposed'",
            )
            .bind(member.team_id),
          db
            .prepare(
              "DELETE FROM club_roster WHERE team_id=? AND EXISTS(SELECT 1 FROM club_teams WHERE id=? AND status='declined')",
            )
            .bind(member.team_id, member.team_id),
        ]);
        return json({ ok: true });
      }
      const r = await db
        .prepare(
          "UPDATE club_teams SET confirmations=json_insert(confirmations,'$[#]',?), status=CASE WHEN json_array_length(confirmations)=2 THEN 'pending' ELSE 'proposed' END WHERE id=? AND status='proposed' AND NOT EXISTS(SELECT 1 FROM json_each(confirmations) WHERE value=?)",
        )
        .bind(memberId, member.team_id, memberId)
        .run();
      if (!r.meta.changes)
        return json({ error: "你已确认或队伍状态已变化" }, 409);
      return json({ ok: true });
    }
    if (p[0] === "projects") {
      const formatProjectRow = (r: any) => {
        let authorNickname = "物联网社成员";
        let authorMajor = "";
        let authorGrade = "";
        if (r.member_profile) {
          try {
            const parsed = JSON.parse(r.member_profile);
            if (typeof parsed?.nickname === "string" && parsed.nickname.trim()) {
              authorNickname = parsed.nickname.trim();
            }
            if (typeof parsed?.major === "string") authorMajor = parsed.major.trim();
            if (typeof parsed?.grade === "string") authorGrade = parsed.grade.trim();
          } catch {
            // Ignore malformed profile JSON and fall back to anonymous club member label.
          }
        }
        return {
          id: r.id,
          title: r.title,
          summary: r.summary,
          track: normalizeTrack(r.track),
          stage: normalizeStage(r.stage),
          lookingFor: parseLookingFor(r.looking_for),
          techStack: typeof r.tech_stack === "string" ? r.tech_stack : "",
          isPublic: r.is_public === undefined ? true : Boolean(r.is_public),
          createdAt: r.created_at,
          updatedAt: r.updated_at || r.created_at,
          authorNickname,
          authorMajor,
          authorGrade,
          isMine: !!memberId && r.member_id === memberId,
          canEdit: (!!memberId && r.member_id === memberId) || admin,
        };
      };

      if (p[1] === "public" && method === "GET") {
        const rows = await db
          .prepare(
            "SELECT p.id,p.member_id,p.title,p.summary,p.track,p.stage,p.looking_for,p.tech_stack,p.is_public,p.created_at,p.updated_at,m.profile AS member_profile FROM club_projects p LEFT JOIN club_members m ON m.id=p.member_id WHERE p.is_public=1 OR p.member_id=? ORDER BY p.created_at DESC LIMIT 100",
          )
          .bind(memberId || "")
          .all();
        return json({ projects: rows.results.map(formatProjectRow) });
      }

      if (method === "GET") {
        requireMember();
        const rows = await db
          .prepare(
            "SELECT p.id,p.member_id,p.title,p.summary,p.track,p.stage,p.looking_for,p.tech_stack,p.is_public,p.created_at,p.updated_at,m.profile AS member_profile FROM club_projects p LEFT JOIN club_members m ON m.id=p.member_id WHERE p.member_id=? ORDER BY p.created_at DESC",
          )
          .bind(memberId)
          .all();
        return json(rows.results.map(formatProjectRow));
      }

      if (method === "POST") {
        requireMember();
        const input = validateProjectPayload(await body());
        const id = uid();
        const stamp = now();
        await db
          .prepare(
            "INSERT INTO club_projects(id,member_id,title,summary,track,stage,looking_for,tech_stack,is_public,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
          )
          .bind(
            id,
            memberId,
            input.title,
            input.summary,
            input.track,
            input.stage,
            JSON.stringify(input.lookingFor),
            input.techStack,
            input.isPublic ? 1 : 0,
            stamp,
            stamp,
          )
          .run();
        const created = await db
          .prepare(
            "SELECT p.id,p.member_id,p.title,p.summary,p.track,p.stage,p.looking_for,p.tech_stack,p.is_public,p.created_at,p.updated_at,m.profile AS member_profile FROM club_projects p LEFT JOIN club_members m ON m.id=p.member_id WHERE p.id=?",
          )
          .bind(id)
          .first();
        return json({ ok: true, id, project: created ? formatProjectRow(created) : null }, 201);
      }

      if (p[1] && (method === "PUT" || method === "DELETE")) {
        if (!memberId && !admin) throw Error("AUTH_REQUIRED");
        const existing = await db
          .prepare("SELECT id,member_id FROM club_projects WHERE id=?")
          .bind(p[1])
          .first<{ id: string; member_id: string }>();
        if (!existing) return json({ error: "项目不存在或已被删除" }, 404);
        if (existing.member_id !== memberId && !admin) {
          return json({ error: "仅项目发起人或管理员可以修改该项目" }, 403);
        }
        if (method === "DELETE") {
          await db.prepare("DELETE FROM club_projects WHERE id=?").bind(existing.id).run();
          return json({ ok: true });
        }
        const input = validateProjectPayload(await body());
        const stamp = now();
        await db
          .prepare(
            "UPDATE club_projects SET title=?,summary=?,track=?,stage=?,looking_for=?,tech_stack=?,is_public=?,updated_at=? WHERE id=?",
          )
          .bind(
            input.title,
            input.summary,
            input.track,
            input.stage,
            JSON.stringify(input.lookingFor),
            input.techStack,
            input.isPublic ? 1 : 0,
            stamp,
            existing.id,
          )
          .run();
        const updated = await db
          .prepare(
            "SELECT p.id,p.member_id,p.title,p.summary,p.track,p.stage,p.looking_for,p.tech_stack,p.is_public,p.created_at,p.updated_at,m.profile AS member_profile FROM club_projects p LEFT JOIN club_members m ON m.id=p.member_id WHERE p.id=?",
          )
          .bind(existing.id)
          .first();
        return json({ ok: true, project: updated ? formatProjectRow(updated) : null });
      }
      return json({ error: "接口不存在" }, 404);
    }
    if (p[0] === "attendance" && method === "POST") {
      requireMember();
      const b = await body();
      const n: any = await db
        .prepare(
          "SELECT id FROM club_notices WHERE id=? AND kind IN ('training','activity') AND status='published'",
        )
        .bind(b.noticeId || "")
        .first();
      if (!n) throw Error("该活动尚未开放报名");
      await db
        .prepare(
          "INSERT OR IGNORE INTO club_attendance(id,notice_id,member_id,created_at) VALUES(?,?,?,?)",
        )
        .bind(uid(), n.id, memberId, now())
        .run();
      return json({ ok: true });
    }
    if (p[0] === "admin") {
      if (!admin && !(contentEditor && p[1] === "notices" && ["GET", "POST", "PUT"].includes(method)))
        return json({ error: "没有此项管理权限" }, admin || contentEditor ? 403 : 401);
      if (p[1] === "accounts") {
        if (method === "POST") return json(await provisionAccount(db, await body()), 201);
        if (method === "GET") {
          const rows = await db.prepare(
            "SELECT a.id,a.username,a.real_name,a.student_id,a.must_change,r.requested_at FROM club_accounts a LEFT JOIN club_recoveries r ON r.account_id=a.id AND r.resolved_at IS NULL ORDER BY r.requested_at DESC,a.created_at DESC LIMIT 500",
          ).all();
          return json(rows.results);
        }
      }
      if (p[1] === "recoveries" && method === "POST") {
        const b = await body();
        if (typeof b.accountId !== "string" || typeof b.requestedAt !== "string") throw Error("申请信息无效。");
        return json(await approveRecovery(db, b.accountId, b.requestedAt));
      }
      if (p[1] === "overview" && method === "GET") {
        const members: any = await db
          .prepare(
            "SELECT COUNT(*) total,SUM(CASE WHEN report IS NOT NULL THEN 1 ELSE 0 END) assessed,SUM(CASE WHEN status='active' AND id NOT IN(SELECT member_id FROM club_roster) THEN 1 ELSE 0 END) unmatched FROM club_members WHERE status='active'",
          )
          .first();
        const teams: any = await db
          .prepare(
            "SELECT COUNT(*) total,SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) approved FROM club_teams",
          )
          .first();
        const attendance: any = await db
          .prepare("SELECT COUNT(*) total FROM club_attendance")
          .first();
        const profiles = await db
          .prepare(
            "SELECT report FROM club_members WHERE status='active' AND report IS NOT NULL",
          )
          .all();
        const distribution = dimensions.map((d) => ({
          dimension: d,
          name: dimensionNames[d],
          count: profiles.results.filter((r: any) =>
            JSON.parse(r.report).directions.some((x: any) => x.dimension === d),
          ).length,
        }));
        const auditRows = await db
          .prepare("SELECT * FROM club_audit ORDER BY created_at DESC LIMIT 20")
          .all();
        return json({
          members,
          teams,
          attendance: attendance.total,
          distribution,
          audit: auditRows.results,
        });
      }
      if (p[1] === "recruitment-import") {
        if (method === "GET") {
          const [document, chunks, activities] = await Promise.all([
            db.prepare("SELECT * FROM club_recruitment_document WHERE id=1").first(),
            db.prepare("SELECT id,title,content,published FROM club_recruitment_knowledge WHERE source='upload' ORDER BY id").all(),
            db.prepare("SELECT id,title,event_at,location,kind FROM club_notices WHERE status='published' AND kind!='competition' ORDER BY created_at DESC LIMIT 200").all(),
          ]);
          return json({ document, chunks: chunks.results, activities: activities.results });
        }
        if (method === "POST") {
          const input = await body(1100000);
          if (typeof input.filename !== "string" || typeof input.text !== "string" || typeof input.published !== "boolean" || !Number.isInteger(input.version) || input.version < 0)
            throw Error("文件参数无效，请刷新知识库页面");
          const chunks = splitKnowledgeFile(input.filename, input.text);
          const manual = await db.prepare("SELECT COUNT(*) AS total FROM club_recruitment_knowledge WHERE source<>'upload'").first<{total:number}>();
          if ((manual?.total ?? 0) + chunks.length > 200) throw Error("导入后知识条目超过200条，请缩减文件");
          const revision = uid();
          const check = "EXISTS(SELECT 1 FROM club_recruitment_document WHERE id=1 AND revision=?)";
          const result = await db.batch([
            db.prepare("UPDATE club_recruitment_document SET filename=?,version=version+1,revision=?,imported_at=? WHERE id=1 AND version=?")
              .bind(input.filename, revision, now(), input.version),
            db.prepare("DELETE FROM club_recruitment_knowledge WHERE source='upload' AND " + check).bind(revision),
            ...chunks.map((chunk, index) => db.prepare(
              "INSERT INTO club_recruitment_knowledge(id,title,content,published,updated_at,source) SELECT ?,?,?,?,?, 'upload' WHERE " + check,
            ).bind("upload:" + revision + ":" + String(index).padStart(3,"0"), chunk.title, chunk.content, Number(input.published), now(), revision)),
            db.prepare("INSERT INTO club_audit(id,action,detail,created_at) SELECT ?,?,?,? WHERE " + check)
              .bind(uid(), "recruitment_file_imported", JSON.stringify({ filename: input.filename, chunks: chunks.length }), now(), revision),
          ]);
          if (!result[0].meta.changes) return json({ error: "知识库已被其他管理员更新，请刷新后重新导入" }, 409);
          return json({ ok: true, chunks: chunks.length });
        }
      }
      if (p[1] === "recruitment-contacts") {
        if (method === "GET") return json((await db.prepare(
          "SELECT * FROM club_recruitment_contacts ORDER BY CASE id WHEN 'president' THEN 1 WHEN 'official' THEN 2 WHEN 'treasury' THEN 3 ELSE 4 END",
        ).all()).results);
        if (method === "POST") {
          const input = await body(1450000);
          if (!["president", "official", "treasury", "group"].includes(input.id) ||
              typeof input.image !== "string" || input.image.length > 1398140 ||
              !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(input.image) ||
              typeof input.link !== "string" || input.link.length > 2000)
            throw Error("请上传不超过1MB的PNG、JPEG或WebP二维码");
          if (input.link) {
            let link: URL;
            try { link = new URL(input.link); } catch { throw Error("跳转链接无效"); }
            if (!["http:", "https:"].includes(link.protocol) || link.username || link.password)
              throw Error("请使用HTTP或HTTPS跳转链接");
          }
          await db.batch([
            db.prepare("UPDATE club_recruitment_contacts SET image=?,link=?,updated_at=? WHERE id=?")
              .bind(input.image, input.link.trim(), now(), input.id),
            audit("recruitment_contact_updated", { id: input.id }),
          ]);
          return json({ ok: true });
        }
      }
      if (p[1] === "recruitment-knowledge") {
        if (method === "GET") return json((await db.prepare(
          "SELECT * FROM club_recruitment_knowledge ORDER BY updated_at DESC,id LIMIT 200",
        ).all()).results);
        if (method === "POST") {
          const input = await body(16000);
          const title = typeof input.title === "string" ? input.title.trim() : "";
          const content = typeof input.content === "string" ? input.content.trim() : "";
          if (!title || title.length > 100 || !content || content.length > 5000 || typeof input.published !== "boolean")
            throw Error("请填写标题（最多100字）、正文（最多5000字）和发布状态");
          if (input.id !== undefined && (typeof input.id !== "string" || input.id.length > 80))
            throw Error("知识条目标识无效");
          const id = input.id || uid();
          const existing = await db.prepare("SELECT id FROM club_recruitment_knowledge WHERE id=?").bind(id).first();
          if (!existing && (await db.prepare("SELECT COUNT(*) AS count FROM club_recruitment_knowledge").first<{ count: number }>())!.count >= 200)
            throw Error("知识库最多保存200条，请编辑已有条目");
          await db.batch([
            db.prepare("INSERT INTO club_recruitment_knowledge(id,title,content,published,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,content=excluded.content,published=excluded.published,updated_at=excluded.updated_at")
              .bind(id, title, content, Number(input.published), now()),
            audit("recruitment_knowledge_saved", { id, published: input.published }),
          ]);
          return json({ ok: true });
        }
      }
      if (p[1] === "members" && method === "GET") {
        const rows = await db
          .prepare(
            "SELECT m.id,m.profile,m.report,m.assessment_id,m.status,m.created_at,m.updated_at,r.team_id FROM club_members m LEFT JOIN club_roster r ON r.member_id=m.id ORDER BY m.created_at DESC LIMIT 5000",
          )
          .all();
        return json(
          rows.results.map((r: any) => ({
            ...r,
            profile: JSON.parse(r.profile),
            report: r.report ? JSON.parse(r.report) : null,
          })),
        );
      }
      if (p[1] === "member" && method === "POST") {
        const b = await body();
        const target: any = await db
          .prepare("SELECT * FROM club_members WHERE id=?")
          .bind(b.id || "")
          .first();
        if (!target) throw Error("成员不存在");
        const roster = await db
          .prepare("SELECT member_id FROM club_roster WHERE member_id=?")
          .bind(target.id)
          .first();
        if (roster && ["reset", "archive", "anonymize"].includes(b.action))
          throw Error("请先在队伍管理中解除该成员所在队伍");
        if (b.action === "reset") {
          await db.batch([
            db
              .prepare(
                "UPDATE club_runs SET status='invalidated' WHERE member_id=?",
              )
              .bind(target.id),
            db
              .prepare(
                "UPDATE club_members SET report=NULL,assessment_id=NULL,updated_at=? WHERE id=?",
              )
              .bind(now(), target.id),
            db
              .prepare("DELETE FROM club_choices WHERE source=? OR target=?")
              .bind(target.id, target.id),
            audit("assessment_reset", {
              id: target.id,
              reason: String(b.reason || "管理员处理异常").slice(0, 200),
            }),
          ]);
          return json({ ok: true });
        }
        if (b.action === "archive" || b.action === "restore") {
          await db.batch([
            db
              .prepare("UPDATE club_members SET status=? WHERE id=?")
              .bind(b.action === "archive" ? "archived" : "active", target.id),
            db
              .prepare("DELETE FROM club_choices WHERE source=? OR target=?")
              .bind(target.id, target.id),
            audit(b.action, { id: target.id }),
          ]);
          return json({ ok: true });
        }
        if (b.action === "anonymize") {
          const q = JSON.parse(target.profile);
          Object.assign(q, {
            nickname: "已匿名成员",
            realName: "已匿名",
            studentId: "已删除",
            contact: "已删除",
            wechat: "",
            email: "",
            bio: "",
            major: "未保留",
            college: "未保留",
            campus: "",
            matchConsent: false,
            contactConsent: false,
          });
          await db.batch([
            db
              .prepare(
                "UPDATE club_members SET profile=?,report=NULL,assessment_id=NULL,status='archived' WHERE id=?",
              )
              .bind(JSON.stringify(q), target.id),
            db
              .prepare("DELETE FROM club_runs WHERE member_id=?")
              .bind(target.id),
            db
              .prepare("DELETE FROM club_choices WHERE source=? OR target=?")
              .bind(target.id, target.id),
            audit("anonymized", { id: target.id }),
          ]);
          return json({ ok: true });
        }
        throw Error("操作无效");
      }
      if (p[1] === "questions" && method === "GET") return json(await bank());
      if (p[1] === "questions" && method === "PUT") {
        const b = await body();
        validateBank(b);
        const original = (await bank()).find((q) => q.id === b.id);
        if (!original) throw Error("题目不存在");
        if (b.dimension !== original.dimension)
          throw Error("题目维度不能变更");
        if (typeof b.enabled !== "boolean") throw Error("请选择启用状态");
        if (
          !b.enabled &&
          (await bank()).filter(
            (q) => q.dimension === b.dimension && q.enabled && q.id !== b.id,
          ).length < questionsPerCategory
        )
          throw Error("每类至少保留两道启用题目");
        await db.batch([
          db
            .prepare(
              "INSERT INTO club_questions(id,dimension,content,enabled,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET content=excluded.content,enabled=excluded.enabled,updated_at=excluded.updated_at",
            )
            .bind(
              b.id,
              b.dimension,
              JSON.stringify({ ...b, illustration: original.illustration, illustratedOptions: original.illustratedOptions }),
              b.enabled ? 1 : 0,
              now(),
            ),
          audit("question_updated", { id: b.id }),
        ]);
        return json({ ok: true });
      }
      if (p[1] === "runs" && method === "GET") {
        const rows = await db
          .prepare(
            `SELECT r.id,r.member_id,r.created_at,r.completed_at,r.status,r.analysis,
              (SELECT COUNT(*) FROM club_visibility v WHERE v.run_id=r.id) AS hidden_count,
              (SELECT COUNT(*) FROM club_visibility v WHERE v.run_id=r.id AND v.duration_ms IS NULL) AS hidden_unfinished,
              COALESCE((SELECT SUM(v.duration_ms) FROM club_visibility v WHERE v.run_id=r.id),0) AS hidden_ms
             FROM club_runs r ORDER BY r.created_at DESC LIMIT 1000`,
          )
          .all();
        return json(
          rows.results.map((r: any) => ({
            ...r,
            analysis: r.analysis ? JSON.parse(r.analysis) : null,
            visibilityTracked: r.id.startsWith(runPrefix),
          })),
        );
      }
      if (p[1] === "matches" && method === "GET") {
        const [entries, choices, pool, assessed] = await Promise.all([
          db.prepare(`
            SELECT e.member_id AS memberId,
              COALESCE(NULLIF(json_extract(m.profile,'$.nickname'),''),a.username,'成员') AS nickname,
              e.current_size AS currentSize,e.joined_at AS joinedAt,
              t.id AS teamId,t.name AS teamName,r.confirmed,
              CASE WHEN t.id IS NULL THEN 'matching'
                   WHEN EXISTS(SELECT 1 FROM club_competition_rosters pending
                               WHERE pending.team_id=t.id AND pending.confirmed=0) THEN 'pending'
                   ELSE 'confirmed' END AS status
            FROM club_competition_entries e
            LEFT JOIN club_members m ON m.id=e.member_id
            LEFT JOIN club_accounts a ON a.id=e.member_id
            LEFT JOIN club_competition_rosters r ON r.competition_id=e.competition_id AND r.member_id=e.member_id
            LEFT JOIN club_competition_teams t ON t.id=r.team_id
            WHERE e.competition_id='mcm'
            ORDER BY e.joined_at DESC,e.member_id
          `).all(),
          db.prepare(`
            SELECT c.source,c.target,
              EXISTS(SELECT 1 FROM club_competition_choices reverse
                     WHERE reverse.competition_id=c.competition_id AND reverse.source=c.target
                     AND reverse.target=c.source) AS mutual
            FROM club_competition_choices c WHERE c.competition_id='mcm'
            ORDER BY c.source,c.target
          `).all(),
          db.prepare(`
            SELECT e.member_id AS id,e.current_size AS size,m.profile,m.report,m.status
            FROM club_competition_entries e JOIN club_members m ON m.id=e.member_id
            WHERE e.competition_id='mcm' AND e.current_size IN (1,2) AND m.status='active' AND m.report IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM club_competition_rosters r WHERE r.competition_id=e.competition_id AND r.member_id=e.member_id)
          `).all<Parameters<typeof rankCompetitionCandidates>[0]>(),
          db.prepare("SELECT COUNT(*) AS total FROM club_members WHERE status='active' AND report IS NOT NULL").first<{ total: number }>(),
        ]);
        return json({
          entries: entries.results, choices: choices.results,
          recommendations: (assessed?.total ?? 0) >= 10 ? pool.results.map(member => ({
            memberId: member.id,
            candidates: rankCompetitionCandidates(member, pool.results).map(({ id, nickname }) => ({ id, nickname })),
          })) : [],
        });
      }
      if (p[1] === "teams" && method === "GET") {
        const [legacy, competitions, rosters] = await Promise.all([
          db.prepare("SELECT * FROM club_teams ORDER BY created_at DESC").all(),
          db.prepare(`
            SELECT t.*,CASE WHEN t.competition_id='mcm' THEN '美赛组队'
              ELSE COALESCE(n.title,'比赛组队') END AS competition_title
            FROM club_competition_teams t
            LEFT JOIN club_notices n ON n.id=t.competition_id
            ORDER BY t.created_at DESC,t.id
          `).all(),
          db.prepare(`
            SELECT r.team_id,r.member_id,r.confirmed,
              COALESCE(NULLIF(json_extract(m.profile,'$.nickname'),''),a.username,'成员') AS nickname
            FROM club_competition_rosters r
            LEFT JOIN club_members m ON m.id=r.member_id
            LEFT JOIN club_accounts a ON a.id=r.member_id
            ORDER BY r.team_id,r.member_id
          `).all(),
        ]);
        return json([
          ...competitions.results.map((t: any) => {
            const members = rosters.results.filter((r: any) => r.team_id === t.id);
            return {
              ...t, source: "competition",
              name: t.name || t.competition_title + " · " + t.id.slice(0, 8),
              members: members.map((r: any) => r.member_id),
              memberNames: Object.fromEntries(members.map((r: any) => [r.member_id,r.nickname])),
              confirmations: members.filter((r: any) => r.confirmed).map((r: any) => r.member_id),
              status: members.length && members.every((r: any) => r.confirmed) ? "competition_confirmed" : "competition_pending",
              note: "已登记 " + members.length + " 个账号，填报队伍人数 " + t.team_size + " 人",
            };
          }),
          ...legacy.results.map((r: any) => ({
            ...r, source: "legacy",
            members: JSON.parse(r.members),
            confirmations: JSON.parse(r.confirmations),
          })),
        ]);
      }
      if (p[1] === "teams" && method === "POST") {
        const b = await body();
        if (b.action === "propose") {
          await requireMatchingOpen();
          if (
            !Array.isArray(b.members) ||
            b.members.length !== 3 ||
            new Set(b.members).size !== 3 ||
            b.members.some((x: any) => typeof x !== "string")
          )
            throw Error("请选择三名不同成员");
          const rows = await db
            .prepare(
              "SELECT id,profile,status FROM club_members WHERE id IN (?,?,?)",
            )
            .bind(...b.members)
            .all();
          if (
            rows.results.length !== 3 ||
            rows.results.some(
              (r: any) =>
                r.status !== "active" ||
                !JSON.parse(r.profile).matchConsent,
            )
          )
            throw Error("成员必须处于可匹配状态");
          if (!(await Promise.all(b.members.map(enrolled))).every(Boolean)) throw Error("三位成员均须主动报名美赛组队");
          const id = uid();
          try {
            await db.batch([
              db
                .prepare(
                  "INSERT INTO club_teams(id,name,members,confirmations,status,note,created_at) VALUES(?,?,?,'[]','proposed',?,?)",
                )
                .bind(
                  id,
                  String(b.name || "主办方建议队伍").slice(0, 50),
                  JSON.stringify(b.members),
                  String(b.note || "主办方人工协调，仍需三人逐一确认").slice(
                    0,
                    500,
                  ),
                  now(),
                ),
              ...b.members.map((m: string) =>
                db
                  .prepare(
                    "INSERT INTO club_roster(member_id,team_id) VALUES(?,?)",
                  )
                  .bind(m, id),
              ),
              audit("team_proposed", { id, members: b.members }),
            ]);
          } catch (e) {
            if (String(e).includes("UNIQUE"))
              throw Error("有成员已在其他队伍，请刷新列表");
            throw e;
          }
          return json({ id });
        }
        const t: any = await db
          .prepare("SELECT * FROM club_teams WHERE id=?")
          .bind(b.id || "")
          .first();
        if (!t) throw Error("队伍不存在");
        if (b.action === "approve") {
          if (
            t.status !== "pending" ||
            JSON.parse(t.confirmations).length !== 3
          )
            throw Error("必须等三名成员各自确认后才能审核通过");
          await db.batch([
            db
              .prepare(
                "UPDATE club_teams SET status='approved',note=? WHERE id=? AND status='pending'",
              )
              .bind(String(b.note || "主办方审核通过").slice(0, 500), t.id),
            audit("team_approved", { id: t.id }),
          ]);
          return json({ ok: true });
        }
        if (b.action === "dissolve") {
          await db.batch([
            db
              .prepare(
                "UPDATE club_teams SET status='dissolved',note=? WHERE id=?",
              )
              .bind(
                String(b.note || "主办方调整，释放成员重新匹配").slice(0, 500),
                t.id,
              ),
            db.prepare("DELETE FROM club_roster WHERE team_id=?").bind(t.id),
            audit("team_dissolved", { id: t.id }),
          ]);
          return json({ ok: true });
        }
        throw Error("操作无效");
      }
      if (p[1] === "notices") {
        if (method === "GET") {
          const rows = await db
            .prepare(
              "SELECT n.*,(SELECT COUNT(*) FROM club_attendance WHERE notice_id=n.id) AS participants FROM club_notices n " +
                (admin ? "" : "WHERE n.kind IN ('archive','competition','activity') ") + "ORDER BY created_at DESC",
            )
            .all();
          return json(rows.results);
        }
        if (method === "POST" || method === "PUT") {
          const b = await body(1450000);
          if (!admin && !["archive", "competition", "activity"].includes(b.kind))
            return json({ error: "只能编辑往期活动、竞赛通知和活动报名" }, 403);
          if (
            typeof b.title !== "string" ||
            !b.title.trim() ||
            b.title.length > 120 ||
            typeof b.content !== "string" ||
            !b.content.trim() ||
            b.content.length > 8000 ||
            !["notice", "training", "resource", "team", "archive", "competition", "activity"].includes(b.kind) ||
            !["draft", "published"].includes(b.status)
          )
            throw Error("请填写标题、正文、类型和发布状态");
          if (
            b.eventAt &&
            typeof b.eventAt === "string" &&
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(b.eventAt)
          )
            b.eventAt = new Date(b.eventAt + "+08:00").toISOString();
          if (b.eventAt && !Number.isFinite(Date.parse(b.eventAt)))
            throw Error("活动日期无效");
          if (b.location && String(b.location).length > 200)
            throw Error("地点过长");
          const photo = b.photo || null;
          if (photo !== null && (typeof photo !== "string" || photo.length > 1398140 ||
              !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)))
            throw Error("照片格式无效或超过 1 MB");
          if (method === "POST")
            await db
              .prepare(
                "INSERT INTO club_notices(id,title,content,kind,event_at,location,status,created_at,photo) VALUES(?,?,?,?,?,?,?,?,?)",
              )
              .bind(
                uid(),
                b.title,
                b.content,
                b.kind,
                b.eventAt || null,
                b.location || null,
                b.status,
                now(),
                photo,
              )
              .run();
          else {
            const r = await db
              .prepare(
                "UPDATE club_notices SET title=?,content=?,kind=?,event_at=?,location=?,status=?,photo=? WHERE id=?" +
                  (admin ? "" : " AND kind IN ('archive','competition','activity')"),
              )
              .bind(
                b.title,
                b.content,
                b.kind,
                b.eventAt || null,
                b.location || null,
                b.status,
                photo,
                b.id || "",
              )
              .run();
            if (!r.meta.changes) return json({ error: "通知不存在" }, 404);
          }
          return json({ ok: true });
        }
        if (method === "DELETE") {
          await db.batch([
            db
              .prepare("DELETE FROM club_attendance WHERE notice_id=?")
              .bind(p[2]),
            db.prepare("DELETE FROM club_notices WHERE id=?").bind(p[2]),
          ]);
          return json({ ok: true });
        }
      }
      return json({ error: "管理接口不存在" }, 404);
    }
    return json({ error: "接口不存在" }, 404);
  } catch (e) {
    const message = e instanceof Error ? e.message : "请求失败";
    if (message === "AUTH_REQUIRED")
      return json(
        {
          error: "请先登录，再完成社团信息登记",
          signin: "/signin-with-chatgpt?return_to=/",
        },
        401,
      );
    if (/D1|SQLITE|database|syntax/i.test(message)) {
      console.error(e);
      return json({ error: "服务暂时无法处理请求，请稍后重试" }, 500);
    }
    return json({ error: message }, 400);
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
