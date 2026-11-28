"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  fetchPublicSurveysCached,
  fetchSurveyAdminCached,
  getCachedSurveyAdmin,
  getCachedSurveys,
  setCachedSurveyAdmin,
  setCachedSurveys,
} from "../../lib/surveys-cache";
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  Search,
  LayoutGrid,
  ChartNoAxesCombined,
  FileText,
  ChevronRight,
  Check,
  CheckCheck,
  Clock,
  ShieldCheck,
  Layers,
  SlidersHorizontal,
  X,
  Trash2,
  Copy,
  GripVertical,
  ArrowLeft,
  Download,
  LogOut,
  LockKeyhole,
  Menu,
  CalendarDays,
  Star,
  Users,
  MessageSquare,
  ClipboardList,
  LoaderCircle,
  ChevronDown,
  Pencil,
  ExternalLink,
} from "lucide-react";
import { Question, Survey } from "../lib";
import IotClubLogo from "../iot-logo";
const icons = [Users, MessageSquare, Layers];
const typeNames: Record<string, string> = {
  single: "单项选择",
  multiple: "多项选择",
  rating: "评分量表",
  date: "日期选择",
  select: "下拉选择",
  text: "文字填写",
};
async function api(path: string, method = "GET", body?: any) {
  const r = await fetch("/api/" + path, {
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
const makeQ = (): Question => ({
  id: crypto.randomUUID(),
  title: "",
  type: "single",
  required: true,
  options: ["选项一", "选项二"],
});
function App() {
  const initialSurveys = getCachedSurveys();
  const initialAdmin = getCachedSurveyAdmin();
  const [view, setView] = useState("public"),
    [surveys, setSurveys] = useState<Survey[]>(initialSurveys ?? []),
    [admin, setAdmin] = useState(initialAdmin ?? false),
    [loading, setLoading] = useState(initialSurveys === null),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("全部问卷"),
    [toast, setToast] = useState(""),
    [login, setLogin] = useState(false),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false);
  const [active, setActive] = useState<Survey | null>(null),
    [editor, setEditor] = useState<Survey | null>(null),
    [answers, setAnswers] = useState<Record<string, any>>({}),
    [done, setDone] = useState(false),
    [response, setResponse] = useState<any>(null),
    [page, setPage] = useState(1),
    [deleting, setDeleting] = useState<Survey | null>(null),
    [sort, setSort] = useState("new");
  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 4000);
  };
  const refresh = async (v = view, silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const next =
        v === "public"
          ? await fetchPublicSurveysCached(true)
          : await api("admin/surveys");
      setSurveys(next);
      if (v === "public") setCachedSurveys(next);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    let mounted = true;
    fetchSurveyAdminCached(true)
      .then((isAdmin) => {
        if (mounted) {
          setAdmin(isAdmin);
          setCachedSurveyAdmin(isAdmin);
        }
      })
      .catch(() => {});
    void refresh("public", getCachedSurveys() !== null);
    const id = new URL(location.href).searchParams.get("survey");
    if (id)
      api("surveys/" + encodeURIComponent(id))
        .then((s) => {
          if (!mounted) return;
          setActive(s);
          setAnswers({});
        })
        .catch((e) => {
          if (mounted) setError(e.message);
        });
    return () => {
      mounted = false;
    };
  }, []);
  const navigate = (v: string) => {
    if (v !== "public" && !admin) {
      setLogin(true);
      return;
    }
    setView(v);
    setCategory("全部问卷");
    setQuery("");
    setMenu(false);
    setResponse(null);
    refresh(v);
  };
  const openSurvey = (s: Survey) => {
    setActive(s);
    setAnswers({});
    setDone(false);
    const url = new URL(location.href);
    url.searchParams.set("survey", s.id);
    history.replaceState(null, "", url);
  };
  const closeSurvey = () => {
    setActive(null);
    setDone(false);
    setError("");
    const u = new URL(location.href);
    u.searchParams.delete("survey");
    history.replaceState(null, "", u);
  };
  const filtered = surveys
    .filter(
      (s) =>
        (category === "全部问卷" || s.category === category) &&
        (s.title + s.description).toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "questions"
        ? b.questions.length - a.questions.length
        : (b.createdAt || "").localeCompare(a.createdAt || ""),
    );
  const allCount = surveys.reduce((sum, s) => sum + (s.count || 0), 0);
  const loadResponses = async (s: Survey, p = 1) => {
    setBusy(true);
    try {
      setResponse(
        await api(
          "admin/responses?survey=" + encodeURIComponent(s.id) + "&page=" + p,
        ),
      );
      setPage(p);
    } catch (e: any) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const share = async (s: Survey) => {
    try {
      await navigator.clipboard.writeText(
        location.origin + "/surveys?survey=" + s.id,
      );
      notify("问卷链接已复制");
    } catch {
      notify("复制失败，请从填写页面地址栏复制链接");
    }
  };
  const exportCSV = async () => {
    setBusy(true);
    try {
      let rows: any[] = [];
      for (let p = 1; p <= Math.ceil(response.total / 100); p++) {
        const d = await api(
          "admin/responses?survey=" + response.survey.id + "&page=" + p,
        );
        rows.push(...d.rows);
      }
      const esc = (x: any) =>
        '"' +
        String(Array.isArray(x) ? x.join("；") : (x ?? ""))
          .replace(/^[=+@\-\t\r]/, "'$&")
          .replaceAll('"', '""') +
        '"';
      const data = [
        [
          "提交编号",
          "提交时间",
          ...response.survey.questions.map((q: Question) => q.title),
        ],
        ...rows.map((r) => [
          r.id,
          r.created_at,
          ...response.survey.questions.map((q: Question) => r.answers[q.id]),
        ]),
      ]
        .map((r) => r.map(esc).join(","))
        .join("\r\n");
      const url = URL.createObjectURL(
        new Blob(["\uFEFF" + data], { type: "text/csv;charset=utf-8" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "问卷提交数据.csv";
      a.click();
      URL.revokeObjectURL(url);
      notify("数据已导出");
    } catch (e: any) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="app engineering-surveys">
      <aside className={"sidebar " + (menu ? "mobile-open" : "")}>
        <Link className="brand" href="/" prefetch aria-label="返回物联网社首页">
          <IotClubLogo variant="light" height={30} />
          <span className="survey-brand-text">
            物联网社<span className="brand-en">SURVEYS</span>
          </span>
        </Link>
        <div className="workspace">
          <span className="workspace-avatar">W</span>
          <div>
            社团问卷工作台<small>让每个回答都有价值</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <Link
          className="survey-back-home"
          href="/"
          prefetch
        >
          <ArrowLeft size={14} /> 返回物联网社官网
        </Link>
        <div className="nav-label">问卷工作空间</div>
        <nav>
          <button
            className={view === "public" ? "selected" : ""}
            onClick={() => navigate("public")}
          >
            <LayoutGrid size={19} />
            问卷广场
            {view === "public" && <span className="nav-dot" />}
          </button>
          <button
            className={view === "manage" ? "selected" : ""}
            onClick={() => navigate("manage")}
          >
            <ClipboardList size={19} />
            问卷管理
            {!admin ? (
              <LockKeyhole size={13} className="trailing" />
            ) : (
              view === "manage" && <span className="nav-dot" />
            )}
          </button>
          <button
            className={view === "data" ? "selected" : ""}
            onClick={() => navigate("data")}
          >
            <ChartNoAxesCombined size={19} />
            数据与统计
            {!admin ? (
              <LockKeyhole size={13} className="trailing" />
            ) : (
              view === "data" && <span className="nav-dot" />
            )}
          </button>
        </nav>
        <div className="sidebar-note">
          <div className="mini-art">
            <FileText size={30} />
            <span>
              <Check size={15} />
            </span>
          </div>
          <strong>好问题，带来新发现。</strong>
          <p>
            从收集想法开始，
            <br />
            让你的下一步更有依据。
          </p>
          <button
            onClick={() =>
              admin
                ? setEditor({
                    id: "",
                    title: "",
                    description: "",
                    category: "校园活动",
                    status: "draft",
                    questions: [makeQ()],
                    version: 1,
                  })
                : setLogin(true)
            }
          >
            创建一份问卷 <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="sidebar-bottom">
          <span className="user-avatar">{admin ? "A" : "访"}</span>
          <div>
            <b>{admin ? "工作空间管理员" : "欢迎，探索者"}</b>
            <small>{admin ? "管理员已登录" : "发现值得回答的问题"}</small>
          </div>
          <button
            className="icon-btn"
            title={admin ? "退出登录" : "管理员登录"}
            onClick={async () => {
              if (admin) {
                await api("auth", "DELETE");
                setAdmin(false);
                navigate("public");
                notify("已退出登录");
              } else setLogin(true);
            }}
          >
            {admin ? <LogOut size={17} /> : <ArrowRight size={17} />}
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-btn mobile-toggle"
              onClick={() => setMenu(!menu)}
              aria-label="展开导航"
            >
              <Menu size={20} />
            </button>
            <span>工作空间</span>
            <ChevronRight size={14} />
            <b>
              {view === "public"
                ? "问卷广场"
                : view === "manage"
                  ? "问卷管理"
                  : "数据与统计"}
            </b>
          </div>
          <div className="header-right">
            <span className="live-dot" /> 每个声音，都值得被听见{" "}
            <span className="header-divider" />
            <button
              onClick={() => (admin ? navigate("manage") : setLogin(true))}
            >
              {admin ? "管理工作台" : "管理员入口"}
              <ArrowUpRight size={14} />
            </button>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {view === "public"
                  ? "EXPLORE & PARTICIPATE"
                  : "WORKSPACE OVERVIEW"}
              </div>
              <h1>
                {view === "public"
                  ? "让想法相遇，让回答发声"
                  : view === "manage"
                    ? "管理每一个好问题"
                    : "从回答中，看见全貌"}
              </h1>
              <p>
                {view === "public"
                  ? "探索你感兴趣的问卷，用几分钟，分享你的独特视角。"
                  : view === "manage"
                    ? "创建、发布和管理问卷，让信息收集井井有条。"
                    : "所有提交有迹可循，让每一份反馈成为决策的依据。"}
              </p>
            </div>
            <button
              className="primary heading-action"
              onClick={() =>
                admin
                  ? setEditor({
                      id: "",
                      title: "",
                      description: "",
                      category: "校园活动",
                      status: "draft",
                      questions: [makeQ()],
                      version: 1,
                    })
                  : setLogin(true)
              }
            >
              <Plus size={18} />
              创建问卷
            </button>
          </div>
          {view === "public" && (
            <div
              className="inline-notice"
              style={{
                marginBottom: 20,
                display: "flex",
                gap: 16,
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span>准备参加美赛？请使用专属登记、十题测评与组队流程。</span>
              <a
                href="/#join"
                className="text-btn"
                style={{ whiteSpace: "nowrap" }}
              >
                前往美赛登记 →
              </a>
            </div>
          )}
          {view === "public" && (
            <section className="hero">
              <div className="hero-content">
                <span className="hero-tag">
                  <span /> OPEN FOR YOUR IDEAS
                </span>
                <h2>
                  每一个回答，
                  <br />
                  都是改变的开始。
                </h2>
                <p>
                  连接真实的声音，发现更多可能。
                  <br />
                  你的参与，让好的想法走得更远。
                </p>
                <button
                  onClick={() =>
                    document
                      .getElementById("survey-list")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                >
                  探索公开问卷 <ArrowRight size={17} />
                </button>
                <span className="hero-foot">
                  <ShieldCheck size={14} /> 安全收集 · 认真倾听
                </span>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="orbit o1" />
                <div className="orbit o2" />
                <div className="art-spark spark1">✦</div>
                <div className="art-spark spark2">✦</div>
                <div className="art-card back-card">
                  <div className="art-card-top" />
                  <div className="art-line" />
                  <div className="art-line short" />
                </div>
                <div className="art-card front-card">
                  <div className="art-card-title">
                    <span className="art-logo">
                      <Layers size={17} />
                    </span>{" "}
                    YOUR VOICE MATTERS
                  </div>
                  <div className="art-line dark" />
                  <div className="art-line short" />
                  <div className="art-option">
                    <span className="checked">
                      <Check size={12} />
                    </span>
                    <div />
                  </div>
                  <div className="art-option">
                    <span />
                    <div />
                  </div>
                  <div className="art-option">
                    <span />
                    <div />
                  </div>
                  <div className="art-bottom">
                    <div />
                    <ArrowRight size={14} />
                  </div>
                </div>
                <div className="art-badge">
                  <CheckCheck size={18} />
                  <span>想法已被听见</span>
                </div>
                <span className="art-caption">
                  SMALL ANSWERS. BIG POSSIBILITIES.
                </span>
              </div>
            </section>
          )}
          <section className="metrics">
            <div>
              <span className="metric-icon green">
                <FileText size={21} />
              </span>
              <div>
                <span>{view === "public" ? "开放中的问卷" : "问卷总数"}</span>
                <strong>
                  {loading ? "—" : surveys.length}
                  <small>份</small>
                </strong>
              </div>
              <span className="metric-detail">
                {view === "public" ? "随时参与" : "全部状态"}
              </span>
            </div>
            <div>
              <span className="metric-icon blue">
                {view === "public" ? <Layers size={21} /> : <Users size={21} />}
              </span>
              <div>
                <span>{view === "public" ? "覆盖主题" : "累计提交"}</span>
                <strong>
                  {loading
                    ? "—"
                    : view === "public"
                      ? new Set(surveys.map((s) => s.category)).size
                      : allCount}
                  <small>{view === "public" ? "类" : "份"}</small>
                </strong>
              </div>
              <span className="metric-detail">
                {view === "public" ? "多元视角" : "数据库实时统计"}
              </span>
            </div>
            <div>
              <span className="metric-icon orange">
                {view === "public" ? (
                  <Clock size={21} />
                ) : (
                  <CheckCheck size={21} />
                )}
              </span>
              <div>
                <span>{view === "public" ? "平均填写时长" : "已发布问卷"}</span>
                <strong>
                  {view === "public"
                    ? surveys.length
                      ? Math.max(
                          1,
                          Math.round(
                            (surveys.reduce(
                              (n, s) => n + s.questions.length,
                              0,
                            ) /
                              surveys.length) *
                              0.4,
                          ),
                        )
                      : "—"
                    : surveys.filter((s) => s.status === "published").length}
                  <small>{view === "public" ? "分钟" : "份"}</small>
                </strong>
              </div>
              <span className="metric-detail">
                {view === "public" ? "按题量估算" : "正在收集反馈"}
              </span>
            </div>
          </section>
          {response ? (
            <section className="response-panel">
              <div className="section-heading">
                <div>
                  <button
                    className="text-btn"
                    onClick={() => setResponse(null)}
                  >
                    <ArrowLeft size={16} />
                    返回问卷列表
                  </button>
                  <h2>{response.survey.title}</h2>
                  <p>共 {response.total} 份提交 · 每页最多 100 条</p>
                </div>
                <button
                  className="secondary"
                  onClick={exportCSV}
                  disabled={busy || !response.total}
                >
                  <Download size={16} />
                  导出 CSV
                </button>
              </div>
              <div className="answer-stats">
                {response.survey.questions
                  .filter((q: Question) =>
                    ["single", "multiple", "select", "rating"].includes(q.type),
                  )
                  .map((q: Question) => {
                    const vals =
                      q.type === "rating"
                        ? Array.from({ length: q.max || 5 }, (_, i) => i + 1)
                        : q.options;
                    return (
                      <div key={q.id} className="stat-question">
                        <h4>{q.title}</h4>
                        {vals.map((v: any) => {
                          const n = response.rows.filter((r: any) =>
                            Array.isArray(r.answers[q.id])
                              ? r.answers[q.id].includes(v)
                              : r.answers[q.id] === v,
                          ).length;
                          return (
                            <div className="bar-row" key={v}>
                              <span>{v}</span>
                              <div>
                                <i
                                  style={{
                                    width:
                                      (response.rows.length
                                        ? (n / response.rows.length) * 100
                                        : 0) + "%",
                                  }}
                                />
                              </div>
                              <b>{n}</b>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
              </div>
              <p className="muted">
                上方分布统计当前页的 {response.rows.length}{" "}
                份提交；导出包含全部记录。
              </p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>提交时间</th>
                      {response.survey.questions.map((q: Question) => (
                        <th key={q.id}>{q.title}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {response.rows.map((r: any) => (
                      <tr key={r.id}>
                        <td>
                          {new Date(r.created_at).toLocaleString("zh-CN")}
                        </td>
                        {response.survey.questions.map((q: Question) => (
                          <td key={q.id}>
                            {Array.isArray(r.answers[q.id])
                              ? r.answers[q.id].join("、")
                              : (r.answers[q.id] ?? "—")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!response.total && <div className="empty">还没有提交数据</div>}
              </div>
              <div className="pagination">
                <button
                  className="secondary"
                  disabled={page === 1 || busy}
                  onClick={() => loadResponses(response.survey, page - 1)}
                >
                  上一页
                </button>
                <span>
                  第 {page} / {Math.max(1, Math.ceil(response.total / 100))} 页
                </span>
                <button
                  className="secondary"
                  disabled={page * 100 >= response.total || busy}
                  onClick={() => loadResponses(response.survey, page + 1)}
                >
                  下一页
                </button>
              </div>
            </section>
          ) : (
            <section id="survey-list">
              <div className="section-heading">
                <div>
                  <h2>
                    {view === "public"
                      ? "发现问卷"
                      : view === "manage"
                        ? "我的问卷"
                        : "问卷数据"}
                    <span className="count-pill">{surveys.length}</span>
                  </h2>
                  <p>
                    {view === "public"
                      ? "每一份问卷，都是一次有意义的对话。"
                      : "管理问卷状态，查看真实提交与填写人数。"}
                  </p>
                </div>
                <div className="search">
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="搜索问卷名称、关键词…"
                    aria-label="搜索问卷"
                  />
                  {query && (
                    <button
                      className="icon-btn"
                      onClick={() => setQuery("")}
                      aria-label="清空搜索"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>
              <div className="filter-row">
                <div className="tabs">
                  {["全部问卷", ...new Set(surveys.map((s) => s.category))].map(
                    (c) => (
                      <button
                        key={c}
                        className={category === c ? "active" : ""}
                        onClick={() => setCategory(c)}
                      >
                        {c}
                      </button>
                    ),
                  )}
                </div>
                <label className="sort">
                  <SlidersHorizontal size={14} />
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    aria-label="问卷排序"
                  >
                    <option value="new">最新发布</option>
                    <option value="questions">题目数量</option>
                  </select>
                </label>
              </div>
              {loading ? (
                <div className="empty">
                  <LoaderCircle className="spin" /> 正在加载问卷…
                </div>
              ) : error ? (
                <div className="empty error">
                  {error}
                  <button className="secondary" onClick={() => refresh()}>
                    重试
                  </button>
                </div>
              ) : !surveys.length ? (
                <div className="empty">
                  <FileText size={32} />
                  <h3>
                    {view === "public"
                      ? "新的问题，即将开始"
                      : "创建你的第一份问卷"}
                  </h3>
                  <p>
                    {view === "public"
                      ? "目前暂无公开问卷，请稍后再来。"
                      : "可以从空白问卷开始，或导入内置示例。"}
                  </p>
                  {admin && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await api("admin/seed", "POST");
                          await refresh();
                          notify("已添加 3 份示例问卷");
                        } catch (e: any) {
                          notify(e.message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      添加示例问卷
                    </button>
                  )}
                </div>
              ) : !filtered.length ? (
                <div className="empty">
                  没有找到符合条件的问卷
                  <button
                    className="text-btn"
                    onClick={() => {
                      setQuery("");
                      setCategory("全部问卷");
                    }}
                  >
                    清除筛选
                  </button>
                </div>
              ) : (
                <div className="survey-grid">
                  {filtered.map((s, i) => {
                    const Icon = icons[i % icons.length];
                    return (
                      <article className="survey-card" key={s.id}>
                        <div className="card-top">
                          <span className={"card-icon theme-" + (i % 3)}>
                            <Icon size={23} />
                          </span>
                          <span className={"status " + s.status}>
                            <i />
                            {s.status === "published"
                              ? "收集中"
                              : s.status === "draft"
                                ? "草稿"
                                : "已关闭"}
                          </span>
                        </div>
                        <span className="card-category">{s.category}</span>
                        <h3>{s.title}</h3>
                        <p>
                          {s.description || "一份新的问卷，期待听到你的想法。"}
                        </p>
                        <div className="card-meta">
                          <span>
                            <FileText size={14} />
                            {s.questions.length} 个问题
                          </span>
                          <span>
                            <Clock size={14} />约{" "}
                            {Math.max(1, Math.round(s.questions.length * 0.4))}{" "}
                            分钟
                          </span>
                        </div>
                        <div className="card-footer">
                          {view === "public" ? (
                            <>
                              <span className="card-footer-note">
                                期待你的独特视角
                              </span>
                              <button onClick={() => openSurvey(s)}>
                                开始填写 <ArrowUpRight size={17} />
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="card-footer-note">
                                <Users size={14} /> {s.count || 0} 份提交
                              </span>
                              <div className="card-actions">
                                <button
                                  className="icon-btn"
                                  aria-label="复制问卷"
                                  title="复制为新问卷"
                                  onClick={() =>
                                    setEditor({
                                      ...s,
                                      id: "",
                                      title: s.title + "（副本）",
                                      status: "draft",
                                      version: 1,
                                    })
                                  }
                                >
                                  <Copy size={15} />
                                </button>
                                <button
                                  className="icon-btn"
                                  aria-label="分享问卷"
                                  title="复制问卷链接"
                                  onClick={() => share(s)}
                                >
                                  <ExternalLink size={15} />
                                </button>
                                <button
                                  className="icon-btn"
                                  title="编辑问卷"
                                  aria-label="编辑问卷"
                                  onClick={() => setEditor(structuredClone(s))}
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  className="icon-btn danger"
                                  title="删除问卷"
                                  aria-label="删除问卷"
                                  onClick={() => setDeleting(s)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                        {view !== "public" && (
                          <button
                            className="data-link"
                            onClick={() => loadResponses(s)}
                            disabled={busy}
                          >
                            查看提交与统计 <ArrowRight size={15} />
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
              {view === "public" && (
                <div className="participation-note">
                  <ShieldCheck size={18} />
                  <div>
                    <b>放心表达，认真对待每一份反馈</b>
                    <span>
                      填写内容仅供问卷管理者查看。请勿提交密码、证件号等敏感信息。
                    </span>
                  </div>
                  <span className="note-mark">YOUR VOICE, VALUED.</span>
                </div>
              )}
            </section>
          )}
          <footer>
            <span>
              © {new Date().getFullYear()} IOT CLUB · 物联网社
              <span className="footer-dot">·</span>让每个回答都有价值
            </span>
            <span>
              用心提问，真诚倾听 <ArrowUpRight size={12} />
            </span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
      {login && (
        <div className="overlay">
          <form
            className="modal login-modal"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await api("auth", "POST", { password });
                setAdmin(true);
                setLogin(false);
                setPassword("");
                setView("manage");
                await refresh("manage");
                notify("欢迎回来，管理员");
              } catch (e: any) {
                notify(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <button
              type="button"
              className="close"
              onClick={() => setLogin(false)}
              aria-label="关闭登录"
            >
              <X size={20} />
            </button>
            <span className="modal-emblem">
              <LockKeyhole size={26} />
            </span>
            <h2>进入管理工作台</h2>
            <p>创建问卷、管理反馈，让想法变成行动。</p>
            <label>
              管理员口令
              <input
                type="password"
                autoComplete="current-password"
                autoFocus
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="输入部署时设置的管理员口令"
              />
            </label>
            <button className="primary full" disabled={busy}>
              {busy ? "验证中…" : "登录工作台"}
              <ArrowRight size={17} />
            </button>
            <small>管理员会话将在 8 小时后过期。</small>
          </form>
        </div>
      )}
      {active && (
        <div className="overlay">
          <div className="modal survey-modal">
            <button
              className="close"
              onClick={closeSurvey}
              aria-label="关闭问卷"
            >
              <X size={21} />
            </button>
            {done ? (
              <div className="success">
                <span>
                  <CheckCheck size={40} />
                </span>
                <div className="eyebrow">RESPONSE RECEIVED</div>
                <h2>你的声音，我们收到了。</h2>
                <p>感谢你的认真回答。每一份反馈，都让我们更接近好的改变。</p>
                <button className="primary" onClick={closeSurvey}>
                  返回问卷广场 <ArrowRight size={17} />
                </button>
              </div>
            ) : (
              <>
                <div className="survey-intro">
                  <span className="tag">{active.category}</span>
                  <h2>{active.title}</h2>
                  <p>{active.description}</p>
                  <div className="card-meta">
                    <span>
                      <FileText size={14} />
                      {active.questions.length} 个问题
                    </span>
                    <span>
                      <Clock size={14} />约{" "}
                      {Math.max(1, Math.round(active.questions.length * 0.4))}{" "}
                      分钟
                    </span>
                    <span>
                      <ShieldCheck size={14} />
                      必填题标有 *
                    </span>
                  </div>
                </div>
                <div className="progress">
                  <i
                    style={{
                      width:
                        (active.questions.filter(
                          (q) =>
                            answers[q.id] !== undefined &&
                            answers[q.id] !== "" &&
                            (!Array.isArray(answers[q.id]) ||
                              answers[q.id].length),
                        ).length /
                          active.questions.length) *
                          100 +
                        "%",
                    }}
                  />
                </div>
                <form
                  className="survey-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (busy) return;
                    setBusy(true);
                    setError("");
                    try {
                      await api("surveys/" + active.id + "/submit", "POST", {
                        answers,
                        version: active.version,
                      });
                      setDone(true);
                    } catch (e: any) {
                      setError(e.message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {active.questions.map((q, i) => (
                    <fieldset key={q.id} className="question">
                      <legend>
                        <span>{String(i + 1).padStart(2, "0")}</span>
                        {q.title}
                        {q.required && <b className="required">*</b>}
                      </legend>
                      <div className="question-input">
                        {["single", "multiple"].includes(q.type) ? (
                          q.options.map((o) => (
                            <label
                              className={
                                "option " +
                                ((
                                  q.type === "multiple"
                                    ? (answers[q.id] || []).includes(o)
                                    : answers[q.id] === o
                                )
                                  ? "chosen"
                                  : "")
                              }
                              key={o}
                            >
                              <input
                                type={
                                  q.type === "multiple" ? "checkbox" : "radio"
                                }
                                name={q.id}
                                value={o}
                                required={q.type === "single" && q.required}
                                checked={
                                  q.type === "multiple"
                                    ? (answers[q.id] || []).includes(o)
                                    : answers[q.id] === o
                                }
                                onChange={(e) =>
                                  setAnswers((a) => ({
                                    ...a,
                                    [q.id]:
                                      q.type === "multiple"
                                        ? e.target.checked
                                          ? [...(a[q.id] || []), o]
                                          : (a[q.id] || []).filter(
                                              (x: string) => x !== o,
                                            )
                                        : o,
                                  }))
                                }
                              />
                              {o}
                            </label>
                          ))
                        ) : q.type === "select" ? (
                          <select
                            required={q.required}
                            value={answers[q.id] || ""}
                            onChange={(e) =>
                              setAnswers((a) => ({
                                ...a,
                                [q.id]: e.target.value,
                              }))
                            }
                          >
                            <option value="">请选择一项</option>
                            {q.options.map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        ) : q.type === "rating" ? (
                          <>
                            <div
                              className="rating"
                              role="group"
                              aria-label={q.title}
                            >
                              {Array.from(
                                { length: q.max || 5 },
                                (_, n) => n + 1,
                              ).map((n) => (
                                <button
                                  type="button"
                                  key={n}
                                  className={
                                    answers[q.id] === n ? "chosen" : ""
                                  }
                                  aria-pressed={answers[q.id] === n}
                                  onClick={() =>
                                    setAnswers((a) => ({ ...a, [q.id]: n }))
                                  }
                                >
                                  {n}
                                  <Star size={15} />
                                </button>
                              ))}
                            </div>
                            <div className="rating-label">
                              <span>最低</span>
                              <span>最高</span>
                            </div>
                          </>
                        ) : q.type === "date" ? (
                          <input
                            type="date"
                            required={q.required}
                            value={answers[q.id] || ""}
                            onChange={(e) =>
                              setAnswers((a) => ({
                                ...a,
                                [q.id]: e.target.value,
                              }))
                            }
                          />
                        ) : (
                          <textarea
                            maxLength={2000}
                            rows={3}
                            placeholder="请填写你的回答…"
                            required={q.required}
                            value={answers[q.id] || ""}
                            onChange={(e) =>
                              setAnswers((a) => ({
                                ...a,
                                [q.id]: e.target.value,
                              }))
                            }
                          />
                        )}
                      </div>
                    </fieldset>
                  ))}
                  {error && (
                    <div className="inline-error" role="alert">
                      {error}
                    </div>
                  )}
                  <div className="submit-row">
                    <span>
                      <ShieldCheck size={15} />
                      同一浏览器每份问卷限提交一次
                    </span>
                    <button className="primary" disabled={busy}>
                      {busy ? "正在提交…" : "提交问卷"}
                      <ArrowRight size={17} />
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
      {editor && (
        <Editor
          survey={editor}
          onClose={() => setEditor(null)}
          onSave={async (s) => {
            await api(
              "admin/surveys" + (s.id ? "/" + s.id : ""),
              s.id ? "PUT" : "POST",
              s,
            );
            setEditor(null);
            refresh();
            notify("问卷已保存");
          }}
        />
      )}
      {deleting && (
        <div className="overlay">
          <div className="modal login-modal">
            <h2>删除这份问卷？</h2>
            <p>
              「{deleting.title}」及其所有提交记录将被永久删除。建议先导出数据。
            </p>
            <div className="button-row">
              <button className="secondary" onClick={() => setDeleting(null)}>
                取消
              </button>
              <button
                className="primary destructive"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api("admin/surveys/" + deleting.id, "DELETE");
                    setDeleting(null);
                    refresh();
                    notify("问卷已删除");
                  } catch (e: any) {
                    notify(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function Editor({
  survey,
  onClose,
  onSave,
}: {
  survey: Survey;
  onClose: () => void;
  onSave: (s: Survey) => Promise<void>;
}) {
  const [s, setS] = useState(survey),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const locked = !!survey.id && (survey.count || 0) > 0;
  const updateQ = (id: string, patch: Partial<Question>) =>
    setS((s) => ({
      ...s,
      questions: s.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  return (
    <div className="overlay">
      <form
        className="modal editor-modal"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await onSave(s);
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="editor-heading">
          <div>
            <div className="eyebrow">SURVEY BUILDER</div>
            <h2>{s.id ? "编辑问卷" : "创建一份新问卷"}</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="关闭编辑器"
          >
            <X size={22} />
          </button>
        </div>
        <div className="editor-body">
          <label>
            问卷标题
            <input
              required
              maxLength={120}
              value={s.title}
              placeholder="给你的问卷起个名字"
              onChange={(e) => setS({ ...s, title: e.target.value })}
            />
          </label>
          <label>
            问卷描述
            <textarea
              maxLength={2000}
              rows={2}
              value={s.description}
              placeholder="介绍问卷目的和填写说明"
              onChange={(e) => setS({ ...s, description: e.target.value })}
            />
          </label>
          <div className="two-col">
            <label>
              所属分类
              <input
                required
                maxLength={30}
                value={s.category}
                onChange={(e) => setS({ ...s, category: e.target.value })}
              />
            </label>
            <label>
              发布状态
              <select
                value={s.status}
                onChange={(e) => setS({ ...s, status: e.target.value as any })}
              >
                <option value="draft">草稿 · 暂不公开</option>
                <option value="published">发布 · 开始收集</option>
                <option value="closed">关闭 · 停止收集</option>
              </select>
            </label>
          </div>
          <div className="builder-divider">
            <h3>
              题目设计 <span>{s.questions.length} / 50</span>
            </h3>
            <span>6 种题型，灵活组合</span>
          </div>
          {locked && (
            <div className="inline-notice">
              已有填写记录，题目结构已锁定。可编辑标题和发布状态，或复制为新问卷后调整题目。
            </div>
          )}
          {s.questions.map((q, i) => (
            <fieldset className="builder-question" key={q.id} disabled={locked}>
              <div className="builder-q-head">
                <span>
                  <GripVertical size={16} />
                  <b>问题 {String(i + 1).padStart(2, "0")}</b>
                </span>
                <div>
                  <button
                    type="button"
                    className="text-btn"
                    disabled={i === 0}
                    onClick={() =>
                      setS((s) => {
                        const qs = [...s.questions];
                        [qs[i - 1], qs[i]] = [qs[i], qs[i - 1]];
                        return { ...s, questions: qs };
                      })
                    }
                  >
                    上移
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    disabled={s.questions.length === 1}
                    onClick={() =>
                      setS({
                        ...s,
                        questions: s.questions.filter((x) => x.id !== q.id),
                      })
                    }
                    aria-label="删除题目"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <input
                required
                maxLength={300}
                placeholder="请输入题目"
                value={q.title}
                onChange={(e) => updateQ(q.id, { title: e.target.value })}
              />
              <div className="question-settings">
                <select
                  value={q.type}
                  aria-label="题目类型"
                  onChange={(e) =>
                    updateQ(q.id, { type: e.target.value as any, max: 5 })
                  }
                >
                  {Object.entries(typeNames).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={q.required}
                    onChange={(e) =>
                      updateQ(q.id, { required: e.target.checked })
                    }
                  />
                  必填
                </label>
              </div>
              {["single", "multiple", "select"].includes(q.type) && (
                <label className="options-editor">
                  答案选项（每行一个，至少两个）
                  <textarea
                    required
                    rows={Math.min(6, q.options.length + 1)}
                    value={q.options.join("\n")}
                    onChange={(e) =>
                      updateQ(q.id, { options: e.target.value.split("\n") })
                    }
                  />
                </label>
              )}
              {q.type === "rating" && (
                <label>
                  评分上限
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={q.max || 5}
                    onChange={(e) =>
                      updateQ(q.id, { max: Number(e.target.value) })
                    }
                  />
                </label>
              )}
            </fieldset>
          ))}
          <button
            type="button"
            className="add-question"
            disabled={locked || s.questions.length >= 50}
            onClick={() => setS({ ...s, questions: [...s.questions, makeQ()] })}
          >
            <Plus size={17} />
            添加题目
          </button>
          {error && (
            <div className="inline-error" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="editor-footer">
          <span>
            <ShieldCheck size={15} />
            保存后立即应用发布状态
          </span>
          <button type="button" className="secondary" onClick={onClose}>
            取消
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "保存中…" : "保存问卷"}
            <Check size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}
export default App;
