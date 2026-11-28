"use client";
import Link from "next/link";
import RecruitmentKnowledgeAdmin from "./recruitment-knowledge-admin";
import { useEffect, useRef, useState } from "react";
import { prefetchSurveysWorkspace } from "../lib/surveys-cache";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Users,
  BookOpen,
  Network,
  Flag,
  Bell,
  Download,
  Plus,
  Search,
  RefreshCw,
  X,
  Check,
  ShieldCheck,
  ClipboardList,
  KeyRound,
} from "lucide-react";
import { dimensions, assessmentCategoryNames, assessmentImage, formatContact } from "./club-domain";
export async function clubApi(path: string, method = "GET", body?: any) {
  const r = await fetch("/api/club/" + path, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let d: any = null;
  try {
    d = text ? JSON.parse(text) : {};
  } catch {
    throw Error(`服务暂时返回了非预期响应（HTTP ${r.status}），请刷新页面后重试`);
  }
  if (!r.ok) throw Error(d?.error || "请求失败");
  return d;
}
const statuses: Record<string, string> = {
  competition_confirmed: "已组队",
  competition_pending: "等待成员确认",
  proposed: "等待成员确认",
  pending: "等待主办方审核",
  approved: "已审核通过",
  declined: "成员未接受",
  dissolved: "已解除",
};
export function downloadCSV(name: string, rows: any[][]) {
  const esc = (x: any) =>
    '"' +
    String(Array.isArray(x) ? x.join("、") : (x ?? ""))
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".csv";
  a.click();
  URL.revokeObjectURL(url);
}
export default function ClubAdmin({
  onBack,
  notify,
  contentOnly = false,
}: {
  onBack: () => void;
  notify: (s: string) => void;
  contentOnly?: boolean;
}) {
  const [tab, setTab] = useState(contentOnly ? "notices" : "overview"),
    [data, setData] = useState<any>(null),
    [loadedTab, setLoadedTab] = useState(""),
    [members, setMembers] = useState<any[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [major, setMajor] = useState("全部专业"),
    [grade, setGrade] = useState("全部年级"),
    [teamFilter, setTeamFilter] = useState("全部状态"),
    [dim, setDim] = useState("all"),
    [edit, setEdit] = useState<any>(null),
    [notice, setNotice] = useState<any>(null),
    [team, setTeam] = useState<any>(null),
    [confirm, setConfirm] = useState<any>(null),
    [runs, setRuns] = useState<any[]>([]),
    [createdAccount, setCreatedAccount] = useState<{ username: string; studentId: string; isNew: boolean; initialPassword?: string } | null>(null),
    [resetAccount, setResetAccount] = useState<{ username: string; password: string } | null>(null);
  const loadId = useRef(0);
  const tabCacheRef = useRef<Record<string, any>>({});
  const switchTab = (nextTab: string) => {
    setTab(nextTab);
    setQuery("");
    setCreatedAccount(null);
    setResetAccount(null);
    setError("");
    if (Object.prototype.hasOwnProperty.call(tabCacheRef.current, nextTab)) {
      setData(tabCacheRef.current[nextTab]);
      setLoadedTab(nextTab);
    }
  };
  const load = async (t = tab) => {
    const requestId = ++loadId.current;
    setBusy(true);
    setError("");
    try {
      const endpoint =
        t === "bank"
          ? "questions"
          : t === "overview"
            ? "overview"
            : t === "matches"
              ? "matches"
              : t;
      const result = await clubApi("admin/" + endpoint);
      const memberRows = t === "teams"
        ? await clubApi("admin/members")
        : null;
      const runRows = t === "bank" ? await clubApi("admin/runs") : null;
      if (requestId !== loadId.current) return;
      tabCacheRef.current[t] = result;
      setData(result);
      setLoadedTab(t);
      if (memberRows) setMembers(memberRows);
      if (runRows) setRuns(runRows);
    } catch (e: any) {
      if (requestId === loadId.current) setError(e.message);
    } finally {
      if (requestId === loadId.current) setBusy(false);
    }
  };
  useEffect(() => {
    load(tab);
  }, [tab]);
  useEffect(() => {
    if (tab !== "matches") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load("matches");
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [tab]);
  const action = async (path: string, b: any) => {
    setBusy(true);
    try {
      await clubApi("admin/" + path, "POST", b);
      notify("操作已保存");
      setConfirm(null);
      setTeam(null);
      await load();
    } catch (e: any) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const name = (id: string) =>
    members.find((m) => m.id === id)?.profile.nickname || "成员资料已归档";
  const renderedTab = loadedTab;
  const isSyncingTab = busy && loadedTab !== tab;
  const filtered =
    renderedTab === "members" && Array.isArray(data)
      ? data.filter(
          (m: any) =>
            JSON.stringify(m.profile)
              .toLowerCase()
              .includes(query.toLowerCase()) &&
            (major === "全部专业" || m.profile.major === major) &&
            (grade === "全部年级" || m.profile.grade === grade) &&
            (teamFilter === "全部状态" ||
              (teamFilter === "未组队"
                ? !m.team_id
                : teamFilter === "已组队"
                  ? !!m.team_id
                  : m.status === "archived")),
        )
      : [];
  const exportMembers = () =>
    downloadCSV("物联网社_报名与组队需求", [
      [
        "昵称",
        "真实姓名",
        "学号",
        "专业",
        "年级",
        "学院",
        "联系方式",
        "组队情况",
        "可投入时间",
        "沟通时段",
        "参赛意愿",
        "方向",
        "工具",
        "兴趣",
        "测评状态",
        "队伍编号",
        "资料状态",
      ],
      ...filtered.map((m: any) => [
        m.profile.nickname,
        m.profile.realName,
        m.profile.studentId,
        m.profile.major,
        m.profile.grade,
        m.profile.college,
        formatContact(m.profile),
        m.team_id ? "已有平台队伍" : "尚未组队",
        m.profile.hours,
        m.profile.slots,
        m.profile.effort,
        m.profile.roles,
        m.profile.tools,
        m.profile.interests,
        m.report ? "已完成" : "未完成",
        m.team_id || "",
        m.status,
      ]),
    ]);
  return (
    <section className="ic-admin ic-section" data-testid="organizer-workspace">
      <div className="ic-section-title ic-admin-head">
        <div>
          <span className="ic-kicker">ORGANIZER WORKSPACE</span>
          <h1>
            主办方工作台
          </h1>
          <p>以学生选择为前提，让每一次协作有据可依。</p>
        </div>
        <button className="ic-button light ic-admin-back-btn" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>返回社团首页</span>
        </button>
      </div>
      <div className={`ic-admin-tabs${busy ? " is-loading" : ""}`} role="tablist" aria-label="主办方工作台分区">
        {[
          ["overview", "数据总览", BarChart3],
          ["members", "学生信息", Users],
          ["accounts", "成员账号", KeyRound],
          ["bank", "测评题库", BookOpen],
          ["matches", "匹配管理", Network],
          ["teams", "队伍管理", Flag],
          ["notices", "通知发布", Bell],
          ["recruitment-knowledge", "招新知识库", BookOpen],
        ].filter(([id]) => !contentOnly || id === "notices").map(([id, label, Icon]: any) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "active" : ""}
            onClick={() => switchTab(id)}
          >
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
        {!contentOnly && (
          <Link
            href="/surveys"
            prefetch
            className="ic-admin-survey-link"
            onMouseEnter={prefetchSurveysWorkspace}
            onFocus={prefetchSurveysWorkspace}
          >
            <span>问卷管理</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
        {busy && <span className="ic-admin-tab-progress" aria-hidden="true" />}
      </div>
      {error ? (
        <div className="ic-callout error">
          {error}
          <button className="ic-button light" onClick={() => load()}>
            重试
          </button>
          {error.includes("登录") && (
            <Link href="/surveys" prefetch className="ic-button">
              前往管理员登录
            </Link>
          )}
        </div>
      ) : !data || !renderedTab ? (
        <div className="ic-admin-stage-placeholder" role="status" aria-live="polite" />
      ) : (
        <div key={renderedTab} className={`ic-admin-stage${isSyncingTab ? " is-syncing" : ""}`}>
          {renderedTab === "accounts" && (
            <>
              <form className="ic-registration-form" onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const fields = new FormData(form);
                setCreatedAccount(null);
                setBusy(true);
                try {
                  const result = await clubApi("admin/accounts", "POST", {
                    realName: fields.get("realName"),
                    studentId: fields.get("studentId"),
                    initialPassword: fields.get("initialPassword") || undefined,
                  });
                  setCreatedAccount(result);
                  form.reset();
                  await load();
                } catch (e: any) {
                  notify(e.message);
                } finally {
                  setBusy(false);
                }
              }}>
                <h2>一键注册成员</h2>
                <p>输入姓名和学号，系统会生成姓氏后置的拼音账号。同名账号会自动加数字。</p>
                <div className="ic-form-grid">
                  <label>真实姓名<input name="realName" required maxLength={50} placeholder="例如：李三" /></label>
                  <label>学号<input name="studentId" required minLength={3} maxLength={40} /></label>
                  <label>初始密码<input name="initialPassword" type="password" autoComplete="new-password" minLength={6} maxLength={128} placeholder="6–128 个字符，留空自动生成" /></label>
                </div>
                <button className="ic-button" disabled={busy}><Plus size={16} />一键创建账号</button>
                {createdAccount && (
                  <p className="ic-callout" role="status">
                    {createdAccount.isNew ? (
                      <>已创建 <strong>{createdAccount.username}</strong>。{createdAccount.initialPassword ? <>初始密码为 <code>{createdAccount.initialPassword}</code>。</> : "已设置你填写的初始密码。"}请将账号和初始密码告知成员本人。</>
                    ) : (
                      <>已为已有账号 <strong>{createdAccount.username}</strong> 绑定学号，可使用学号发起找回。</>
                    )}
                  </p>
                )}
              </form>
              <div className="ic-toolbar"><h3>成员账号与找回申请</h3></div>
              <p>确认申请者身份后，再生成临时密码。新临时密码会撤销旧登录状态。</p>
              {resetAccount && (
                <p className="ic-callout" role="status">
                  <strong>{resetAccount.username}</strong> 的临时密码为 <code>{resetAccount.password}</code>。请私下交给本人。
                  <button type="button" className="ic-text-link" onClick={() => setResetAccount(null)}>关闭</button>
                </p>
              )}
              {data.length ? (
                <div className="ic-bank-list">
                  {data.map((row: any) => (
                    <div key={row.id}>
                      <strong>{row.username}</strong>
                      <span>{row.real_name || "旧账号"} · {row.student_id || "学号未绑定"}</span>
                      <span className="ic-tag">{row.requested_at ? "待核验找回申请" : row.must_change ? "使用初始或临时密码" : "已启用"}</span>
                      {row.requested_at && (
                        <button type="button" className="ic-button light" disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            setResetAccount(null);
                            try {
                              const result = await clubApi("admin/recoveries", "POST", {
                                accountId: row.id, requestedAt: row.requested_at,
                              });
                              setResetAccount({ username: row.username, password: result.temporaryPassword });
                              await load();
                            } catch (e: any) {
                              notify(e.message);
                            } finally {
                              setBusy(false);
                            }
                          }}>
                          已核验身份，生成临时密码
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : <div className="ic-empty">尚无成员账号。</div>}
            </>
          )}
          {renderedTab === "overview" && (
            <>
              <div className="ic-stat-grid">
                {[
                  ["有效报名人数", data.members.total || 0, "人"],
                  [
                    "测评完成率",
                    data.members.total
                      ? Math.round(
                          (data.members.assessed / data.members.total) * 100,
                        )
                      : 0,
                    "%",
                  ],
                  ["已确认参赛队伍", data.teams.approved || 0, "队"],
                  ["培训参与登记", data.attendance || 0, "人次"],
                ].map(([label, value, unit]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>
                      {value}
                      <small>{unit}</small>
                    </strong>
                  </div>
                ))}
              </div>
              <div className="ic-two-columns">
                <div className="ic-panel">
                  <h3>能力方向分布</h3>
                  <p className="ic-fine">
                    仅统计报告中的方向标签，不代表能力排名；每人可有至多两个标签。
                  </p>
                  {data.distribution.map((d: any) => (
                    <div className="ic-admin-bar" key={d.dimension}>
                      <span>{d.name}</span>
                      <div>
                        <i
                          style={{
                            width:
                              (data.members.assessed
                                ? (d.count / data.members.assessed) * 100
                                : 0) + "%",
                          }}
                        />
                      </div>
                      <b>{d.count} 人</b>
                    </div>
                  ))}
                </div>
                <div className="ic-panel">
                  <h3>后续需要关注</h3>
                  <div className="ic-summary-row">
                    <span>尚无平台队伍的报名成员</span>
                    <strong>{data.members.unmatched || 0}</strong>
                  </div>
                  <div className="ic-summary-row">
                    <span>尚未完成测评</span>
                    <strong>
                      {(data.members.total || 0) - (data.members.assessed || 0)}
                    </strong>
                  </div>
                  <p className="ic-fine">
                    “尚无平台队伍”包含暂未参加匹配和线下已组队者，可在学生信息页进一步筛选。
                  </p>
                  <button
                    className="ic-button light"
                    onClick={() => switchTab("members")}
                  >
                    查看报名与组队需求 <ArrowRight size={15} />
                  </button>
                </div>
              </div>
              <div className="ic-panel">
                <h3>最近管理记录</h3>
                {data.audit.length ? (
                  data.audit.map((a: any) => (
                    <div className="ic-summary-row" key={a.id}>
                      <span>
                        {a.action} · {a.detail}
                      </span>
                      <small>
                        {new Date(a.created_at).toLocaleString("zh-CN")}
                      </small>
                    </div>
                  ))
                ) : (
                  <p className="ic-fine">暂无管理操作记录。</p>
                )}
              </div>
            </>
          )}
          {renderedTab === "members" && (
            <>
              <div className="ic-toolbar">
                <label className="ic-search">
                  <Search size={16} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="搜索姓名、学号或昵称"
                  />
                </label>
                <select
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                >
                  <option>全部专业</option>
                  {[...new Set(data.map((m: any) => m.profile.major))].map(
                    (x: any) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                >
                  <option>全部年级</option>
                  {["大一", "大二", "大三", "大四", "研究生", "其他"].map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
                <select
                  value={teamFilter}
                  onChange={(e) => setTeamFilter(e.target.value)}
                >
                  {["全部状态", "未组队", "已组队", "已归档"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <button className="ic-button" onClick={exportMembers}>
                  <Download size={15} />
                  导出当前筛选
                </button>
              </div>
              <p className="ic-fine">
                共 {filtered.length}{" "}
                人。此页含私人信息，仅限授权主办方；每次最多加载 5000 条。
              </p>
              <div className="ic-table-wrap">
                <table>
                  <thead>
                    <tr>
                      {[
                        "成员 / 学号",
                        "专业 / 年级",
                        "联系方式",
                        "方向与经验",
                        "匹配状态",
                        "管理操作",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((m: any) => (
                      <tr key={m.id}>
                        <td>
                          <b>{m.profile.nickname}</b>
                          <p>
                            {m.profile.realName} · {m.profile.studentId}
                          </p>
                        </td>
                        <td>
                          {m.profile.major}
                          <p>
                            {m.profile.grade} · {m.profile.college}{m.profile.campus ? " · " + m.profile.campus : ""}
                          </p>
                        </td>
                        <td>{formatContact(m.profile)}</td>
                        <td>
                          {m.profile.roles.join("、")}
                          <p>
                            {m.profile.tools.join("、")} / {m.profile.hours}
                          </p>
                          <p>{m.profile.slots.join("、")}</p>
                        </td>
                        <td>
                          {m.status === "archived"
                            ? "已归档"
                            : m.team_id
                              ? "已有平台队伍"
                              : "尚未组队"}
                          <p>
                            {m.report ? "已测评" : "未测评"} ·{" "}
                            {m.profile.matchConsent ? "接受匹配" : "暂不匹配"}
                          </p>
                          <p>{m.profile.effort}</p>
                        </td>
                        <td>
                          <button
                            onClick={() =>
                              setConfirm({
                                title: "重置测评？",
                                text: "将作废本轮结果与互选记录，允许重新作答。已有队伍需先解除。",
                                path: "member",
                                body: { id: m.id, action: "reset" },
                              })
                            }
                          >
                            处理异常 / 重测
                          </button>
                          <button
                            onClick={() =>
                              setConfirm({
                                title:
                                  m.status === "active"
                                    ? "归档资料？"
                                    : "恢复资料？",
                                text: "归档后退出推荐，联系方式不再开放。",
                                path: "member",
                                body: {
                                  id: m.id,
                                  action:
                                    m.status === "active"
                                      ? "archive"
                                      : "restore",
                                },
                              })
                            }
                          >
                            {m.status === "active" ? "归档" : "恢复"}
                          </button>
                          <button
                            className="ic-danger"
                            onClick={() =>
                              setConfirm({
                                title: "匿名化该成员？",
                                text: "将清除姓名、学号、联系方式、原始测评记录及互选记录，不可恢复。请确认已完成必要归档。",
                                path: "member",
                                body: { id: m.id, action: "anonymize" },
                              })
                            }
                          >
                            匿名化
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!filtered.length && (
                  <div className="ic-empty">没有符合条件的报名信息。</div>
                )}
              </div>
            </>
          )}
          {renderedTab === "bank" && (
            <>
              <div className="ic-toolbar">
                <h3>100 道推理题库 · 五类各抽两道</h3>
                <select value={dim} onChange={(e) => setDim(e.target.value)}>
                  <option value="all">全部维度</option>
                  {dimensions.map((d) => (
                    <option value={d} key={d}>
                      {assessmentCategoryNames[d]}
                    </option>
                  ))}
                </select>
              </div>
              <p className="ic-callout">
                学生每轮作答十题，服务端固定本轮题目并自动判分。答案与解析仅在此管理页展示；修改题目不影响已发出的测评快照。
              </p>
              <div className="ic-panel">
                <h3>测评记录与异常处理</h3>
                <p className="ic-fine">
                  最近 {runs.length} 条（最多 1000
                  条）。切出记录供人工复核。处理重测时，请在学生信息页重置测评，操作会记入日志。
                </p>
                <div className="ic-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>测评编号</th>
                        <th>成员编号</th>
                        <th>状态</th>
                        <th>提交时间</th>
                        <th>切出次数与时长</th>
                        <th>维度检查（管理员）</th>
                      </tr>
                    </thead>
                    <tbody>
                      {runs.map((r) => (
                        <tr key={r.id}>
                          <td>{r.id.slice(0, 16)}…</td>
                          <td>{r.member_id}</td>
                          <td>{r.status}</td>
                          <td>
                            {r.completed_at
                              ? new Date(r.completed_at).toLocaleString("zh-CN")
                              : "尚未提交"}
                          </td>
                          <td>
                            {r.visibilityTracked ? (
                              <>
                                {r.hidden_count} 次 · 约 {Math.round(r.hidden_ms / 1000)} 秒
                                {!!r.hidden_unfinished && <div>{r.hidden_unfinished} 次未记录返回</div>}
                              </>
                            ) : "旧版测评"}
                          </td>
                          <td>
                            {r.analysis
                              ?.map(
                                (a: any) =>
                                  assessmentCategoryNames[
                                    a.dimension as keyof typeof assessmentCategoryNames
                                  ] +
                                  (a.matched
                                    ? "：本题符合答案"
                                    : "：本题待练习"),
                              )
                              .join("；") || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="ic-bank-list">
                {data
                  .filter((q: any) => dim === "all" || q.dimension === dim)
                  .map((q: any) => (
                    <div key={q.id}>
                      <span className="ic-chip">
                        {
                          assessmentCategoryNames[
                            q.dimension as keyof typeof assessmentCategoryNames
                          ]
                        }
                      </span>
                      <code>{q.id}</code>
                      <h4>{q.title}</h4>
                      <span className={"ic-tag " + (!q.enabled ? "muted" : "")}>
                        {q.enabled ? "启用" : "暂停"}
                      </span>
                      <button
                        className="ic-button light"
                        onClick={() => setEdit(structuredClone(q))}
                      >
                        编辑题目
                      </button>
                    </div>
                  ))}
              </div>
            </>
          )}
          {renderedTab === "matches" && (
            <>
              <div className="ic-toolbar">
                <h3>美赛报名与互选</h3>
                <button className="ic-button light" onClick={() => load("matches")} disabled={busy}>
                  <RefreshCw size={15} /> 刷新名单
                </button>
              </div>
              <div className="ic-panel">
                <h3>报名名单 · {data.entries.length} 人</h3>
                {data.entries.map((entry: any) => (
                  <div className="ic-summary-row" key={entry.memberId}>
                    <span>
                      <strong>{entry.nickname}</strong>
                      {" · "}{entry.currentSize === 1 ? "单人报名" : entry.currentSize ? `已有 ${entry.currentSize} 人` : "未填写队伍人数"}
                      {entry.teamName && ` · ${entry.teamName}`}
                      {entry.teamId && !entry.teamName && ` · 队伍 ${entry.teamId.slice(0, 8)}`}
                    </span>
                    <span className="ic-tag">
                      {entry.status === "confirmed" ? "已组队" :
                        entry.status === "pending" ? (entry.confirmed ? "已确认，等队友" : "待本人确认") :
                        entry.currentSize ? "匹配中" : "待更新报名资料"}
                    </span>
                  </div>
                ))}
                {!data.entries.length && <p className="ic-fine">暂无新版美赛报名记录。</p>}
              </div>
              <div className="ic-panel">
                <h3>当前推荐（按匹配度）</h3>
                {data.recommendations?.map((row: any) => (
                  <div className="ic-summary-row" key={row.memberId}>
                    <strong>{data.entries.find((entry: any) => entry.memberId === row.memberId)?.nickname}</strong>
                    <span>{row.candidates.map((candidate: any) => candidate.nickname).join("、") || "暂无合适候选"}</span>
                  </div>
                ))}
                {!data.recommendations?.length && <p className="ic-fine">暂无推荐。</p>}
              </div>
              <div className="ic-panel">
                <h3>互选记录</h3>
                {data.choices.map((choice: any) => (
                  <div className="ic-summary-row" key={choice.source + ":" + choice.target}>
                    <span>
                      {data.entries.find((entry: any) => entry.memberId === choice.source)?.nickname ?? "成员"}
                      {" → "}
                      {data.entries.find((entry: any) => entry.memberId === choice.target)?.nickname ?? "成员"}
                    </span>
                    <b>{choice.mutual ? "双方已选择" : "已选择，等对方回应"}</b>
                  </div>
                ))}
                {!data.choices.length && <p className="ic-fine">暂无互选记录。</p>}
              </div>
            </>
          )}
          {renderedTab === "teams" && (
            <>
              <div className="ic-toolbar">
                <h3>组队结果</h3>
                <button className="ic-button light" disabled={busy} onClick={() => load("teams")}><RefreshCw size={15} /> 刷新队伍</button>
                <div>
                  <button
                    className="ic-button light"
                    onClick={() =>
                      downloadCSV("已确认队伍", [
                        ["队伍", "成员昵称", "成员编号", "状态"],
                        ...data
                          .filter((t: any) => ["approved", "competition_confirmed"].includes(t.status))
                          .map((t: any) => [
                            t.name,
                            t.members.map((id: string) => t.memberNames?.[id] ?? name(id)),
                            t.members,
                            t.status,
                          ]),
                      ])
                    }
                  >
                    <Download size={15} />
                    导出已确认队伍
                  </button>
                  <button
                    className="ic-button"
                    onClick={() => setTeam({ name: "", members: [], note: "" })}
                  >
                    <Plus size={16} />
                    人工建议队伍
                  </button>
                </div>
              </div>
              <p className="ic-callout">
                这里显示各比赛的队伍及成员确认状态。人工建议队伍需三名学生各自确认后审核。
              </p>
              <div className="ic-team-grid">
                {data.map((t: any) => (
                  <div className="ic-panel" key={(t.source ?? "legacy") + ":" + t.id}>
                    <span className="ic-tag">{statuses[t.status]}</span>
                    <h3>{t.name}</h3>
                    {t.source === "competition" && <p>{t.competition_title}</p>}
                    {t.members.map((id: string) => (
                      <div className="ic-summary-row" key={id}>
                        <b>{t.memberNames?.[id] ?? name(id)}</b>
                        <span>
                          {t.confirmations.includes(id)
                            ? "本人已确认"
                            : "待本人确认"}
                        </span>
                      </div>
                    ))}
                    <p className="ic-fine">{t.note}</p>
                    {t.source !== "competition" && <div className="ic-action-row">
                      <button
                        className="ic-button"
                        disabled={busy || t.status !== "pending"}
                        onClick={() =>
                          action("teams", { id: t.id, action: "approve" })
                        }
                      >
                        审核通过
                      </button>
                      <button
                        className="ic-button light"
                        disabled={["dissolved", "declined"].includes(t.status)}
                        onClick={() =>
                          setConfirm({
                            title: "解除该队伍？",
                            text: "成员会重新进入可匹配状态，原队伍保留历史记录。",
                            path: "teams",
                            body: { id: t.id, action: "dissolve" },
                          })
                        }
                      >
                        解除 / 调整
                      </button>
                    </div>}
                  </div>
                ))}
              </div>
              {!data.length && (
                <div className="ic-empty">尚无建议或已确认队伍。</div>
              )}
            </>
          )}
          {renderedTab === "recruitment-knowledge" && <RecruitmentKnowledgeAdmin entries={data} reload={() => load("recruitment-knowledge")} />}
          {renderedTab === "notices" && (
            <>
              <div className="ic-toolbar">
                <h3>活动、资料与通知</h3>
                <button
                  className="ic-button"
                  onClick={() =>
                    setNotice({
                      title: "",
                      content: "",
                      kind: contentOnly ? "archive" : "notice",
                      status: "draft",
                      eventAt: "",
                      location: "",
                    })
                  }
                >
                  <Plus size={16} />
                  发布新内容
                </button>
              </div>
              <div className="ic-notice-list">
                {data.map((n: any) => (
                  <div className="ic-panel" key={n.id}>
                    <span className="ic-tag">
                      {n.status === "published" ? "已发布" : "草稿"} ·{" "}
                      {
                        {
                          notice: "通知",
                          activity: "活动报名",
                          archive: "往期活动",
                          competition: "竞赛通知",
                          training: "培训活动",
                          resource: "资料",
                          team: "组队通知",
                        }[n.kind as "notice"]
                      }
                    </span>
                    <h3>{n.title}</h3>
                    <p className="ic-prewrap">{n.content}</p>
                    <p className="ic-fine">
                      {n.event_at
                        ? new Date(n.event_at).toLocaleString("zh-CN")
                        : ""}{" "}
                      {n.location || ""}{" "}
                      {["training", "activity"].includes(n.kind)
                        ? "· " + n.participants + " 人登记参与"
                        : ""}
                    </p>
                    <div className="ic-action-row">
                      <button
                        className="ic-button light"
                        onClick={() =>
                          setNotice({
                            ...n,
                            eventAt: n.event_at
                              ? new Date(n.event_at)
                                  .toLocaleString("sv-SE", {
                                    timeZone: "Asia/Shanghai",
                                  })
                                  .replace(" ", "T")
                                  .slice(0, 16)
                              : "",
                            location: n.location || "",
                          })
                        }
                      >
                        编辑
                      </button>
                      {!contentOnly && (<button
                        className="ic-button light"
                        onClick={() =>
                          setConfirm({
                            title: "删除这条通知？",
                            text: "将同时删除相关培训参与登记，不可恢复。",
                            custom: async () => {
                              await clubApi("admin/notices/" + n.id, "DELETE");
                              setConfirm(null);
                              load();
                            },
                          })
                        }
                      >
                        删除
                      </button>)}
                    </div>
                  </div>
                ))}
              </div>
              {!data.length && (
                <div className="ic-empty">
                  尚无通知。发布后会显示在社团首页、活动页面与成员工作台。
                </div>
              )}
            </>
          )}
        </div>
      )}
      {edit && (
        <div className="ic-overlay">
          <form
            className="ic-modal"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await clubApi("admin/questions", "PUT", edit);
                setEdit(null);
                load();
                notify("题目已更新");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="ic-modal-head">
              <h2>编辑题目 · {edit.id}</h2>
              <button
                type="button"
                onClick={() => setEdit(null)}
                aria-label="关闭题目编辑"
              >
                <X />
              </button>
            </div>
            <label>
              题干
              <textarea
                required
                value={edit.title}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
              />
            </label>
            <label>
              补充信息 / 小表格
              <textarea
                rows={4}
                value={edit.context || ""}
                onChange={(e) => setEdit({ ...edit, context: e.target.value })}
              />
            </label>
            {edit.illustration && <img className="ic-assessment-image" src={assessmentImage(edit.id)} alt="本题图示" />}
            {edit.options.map((o: string, i: number) => (
              <label key={i}>
                选项 {String.fromCharCode(65 + i)}
                {edit.illustratedOptions && <img className="ic-assessment-choice" src={assessmentImage(edit.id, i)} alt={o} />}
                <input
                  required
                  value={o}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      options: edit.options.map((x: string, n: number) =>
                        n === i ? e.target.value : x,
                      ),
                    })
                  }
                />
              </label>
            ))}
            <label>
              正确答案
              <select
                value={edit.correct}
                onChange={(e) =>
                  setEdit({ ...edit, correct: Number(e.target.value) })
                }
              >
                {edit.options.map((o: string, i: number) => (
                  <option value={i} key={i}>
                    {String.fromCharCode(65 + i)} · {o}
                  </option>
                ))}
              </select>
            </label>
            <label>
              答案解析
              <textarea
                required
                value={edit.explanation}
                onChange={(e) =>
                  setEdit({ ...edit, explanation: e.target.value })
                }
              />
            </label>
            <label className="ic-check">
              <input
                type="checkbox"
                checked={edit.enabled}
                onChange={(e) =>
                  setEdit({ ...edit, enabled: e.target.checked })
                }
              />
              启用此题
            </label>
            <button className="ic-button" disabled={busy}>
              保存题目
            </button>
          </form>
        </div>
      )}
      {notice && (
        <div className="ic-overlay">
          <form
            className="ic-modal"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await clubApi(
                  "admin/notices",
                  notice.id ? "PUT" : "POST",
                  notice,
                );
                setNotice(null);
                load();
                notify("内容已保存");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="ic-modal-head">
              <h2>{notice.id ? "编辑内容" : "发布新内容"}</h2>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="关闭通知编辑"
              >
                <X />
              </button>
            </div>
            <label>
              标题
              <input
                required
                maxLength={120}
                value={notice.title}
                onChange={(e) =>
                  setNotice({ ...notice, title: e.target.value })
                }
              />
            </label>
            <div className="ic-form-grid">
              <label>
                类型
                <select
                  value={notice.kind}
                  onChange={(e) =>
                    setNotice({ ...notice, kind: e.target.value })
                  }
                >
                  {[
                    ["notice", "通知"],
                    ["training", "培训活动"],
                    ["activity", "活动报名"],
                    ["archive", "往期活动"],
                    ["competition", "竞赛通知（发布后开放组队）"],
                    ["resource", "资料"],
                    ["team", "组队通知"],
                  ].filter(([kind]) => !contentOnly || ["archive", "competition", "activity"].includes(kind)).map(([v, l]) => (
                    <option value={v} key={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                状态
                <select
                  value={notice.status}
                  onChange={(e) =>
                    setNotice({ ...notice, status: e.target.value })
                  }
                >
                  <option value="draft">草稿</option>
                  <option value="published">发布</option>
                </select>
              </label>
              <label>
                活动时间（选填，按北京时间）
                <input
                  type="datetime-local"
                  value={notice.eventAt}
                  onChange={(e) =>
                    setNotice({ ...notice, eventAt: e.target.value })
                  }
                />
              </label>
              <label>
                地点（选填）
                <input
                  value={notice.location}
                  onChange={(e) =>
                    setNotice({ ...notice, location: e.target.value })
                  }
                />
              </label>
            </div>
            <label>
              正文
              <textarea
                required
                rows={8}
                maxLength={8000}
                value={notice.content}
                onChange={(e) =>
                  setNotice({ ...notice, content: e.target.value })
                }
              />
            </label>
            <label>
              活动或竞赛照片（JPG、PNG 或 WebP，最多 1 MB）
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (!file) return;
                if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 1024 * 1024) {
                  notify("请选择不超过 1 MB 的 JPG、PNG 或 WebP 图片");
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => setNotice((current: any) => current ? { ...current, photo: reader.result } : current);
                reader.onerror = () => notify("读取图片失败，请重试");
                reader.readAsDataURL(file);
              }} />
            </label>
            {notice.photo && (
              <button type="button" className="ic-button light" onClick={() => setNotice({ ...notice, photo: null })}>
                移除已选照片
              </button>
            )}
            <button className="ic-button" disabled={busy}>
              保存内容
            </button>
          </form>
        </div>
      )}
      {team && (
        <div className="ic-overlay">
          <form
            className="ic-modal"
            onSubmit={(e) => {
              e.preventDefault();
              action("teams", { ...team, action: "propose" });
            }}
          >
            <div className="ic-modal-head">
              <h2>人工建议队伍</h2>
              <button
                type="button"
                onClick={() => setTeam(null)}
                aria-label="关闭队伍编辑"
              >
                <X />
              </button>
            </div>
            <label>
              队伍名称
              <input
                required
                value={team.name}
                onChange={(e) => setTeam({ ...team, name: e.target.value })}
              />
            </label>
            <p className="ic-fine">
              选择恰好 3 名当前未加入平台队伍、同意匹配的成员。
            </p>
            <div className="ic-member-checks">
              {members
                .filter(
                  (m) =>
                    m.status === "active" &&
                    !m.team_id &&
                    m.profile.matchConsent,
                )
                .map((m) => (
                  <label className="ic-check" key={m.id}>
                    <input
                      type="checkbox"
                      checked={team.members.includes(m.id)}
                      onChange={(e) =>
                        setTeam({
                          ...team,
                          members: e.target.checked
                            ? [...team.members, m.id]
                            : team.members.filter((x: string) => x !== m.id),
                        })
                      }
                    />
                    {m.profile.nickname} · {m.profile.major}
                  </label>
                ))}
            </div>
            <label>
              协调说明
              <textarea
                value={team.note}
                onChange={(e) => setTeam({ ...team, note: e.target.value })}
              />
            </label>
            <button
              className="ic-button"
              disabled={busy || team.members.length !== 3}
            >
              发送队伍建议（{team.members.length}/3）
            </button>
          </form>
        </div>
      )}
      {confirm && (
        <div className="ic-overlay">
          <div className="ic-modal small">
            <h2>{confirm.title}</h2>
            <p>{confirm.text}</p>
            <div className="ic-action-row">
              <button
                className="ic-button light"
                onClick={() => setConfirm(null)}
              >
                取消
              </button>
              <button
                className="ic-button"
                disabled={busy}
                onClick={async () => {
                  if (confirm.custom) {
                    setBusy(true);
                    try {
                      await confirm.custom();
                      notify("操作已完成");
                    } catch (e: any) {
                      notify(e.message);
                    } finally {
                      setBusy(false);
                    }
                  } else await action(confirm.path, confirm.body);
                }}
              >
                确认操作
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
