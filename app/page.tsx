"use client";

import IotClubLogo from "./iot-logo";
import { searchClubNotices } from "./engineering-utils";
import "./engineering-ui.css";
import "./editorial-theme.css";

import CompetitionCategoryFilter, { CompetitionTags } from "./competition-category-filter";
import { competitionTags } from "./competition-categories";

import { competitionInfo, competitionDateLabel, sortCompetitionNotices } from "./competition-guide";

import EditorialHome from "./editorial-home";
import ProjectsExploration from "./projects-exploration";
import MemberAccess from "./member-access";
import RecruitmentBot from "./recruitment-bot";
import McmHub from "./mcm-hub";
import { useAssessmentVisibility } from "./use-assessment-visibility";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Plus,
  Minus,
  Menu,
  X,
  Check,
  ChevronRight,
  ChevronDown,
  Cpu,
  Radio,
  Network,
  Code2,
  Layers,
  CalendarDays,
  Clock,
  MapPin,
  Users,
  BookOpen,
  Lightbulb,
  ShieldCheck,
  GitBranch,
  ExternalLink,
  ClipboardList,
  Compass,
  Flag,
  Send,
  RefreshCw,
  Star,
  CheckCircle2,
  Settings2,
  LogIn,
  Bell,
} from "lucide-react";
import ClubAdmin, { clubApi } from "./club-admin";
import CompetitionMatching from "./competition-matching-panel";
import {
  Profile,
  campuses,
  roles,
  tools,
  slots,
  interests,
  efforts,
  dimensionNames,
  assessmentCategoryNames,
  assessmentImage,
  publicQuestion,
  Dimension,
} from "./club-domain";
const emptyProfile: Profile = {
  nickname: "",
  realName: "",
  studentId: "",
  major: "",
  grade: "大二",
  college: "物联网学院",
  campus: "",
  wechat: "",
  email: "",
  hours: "每周 4–8 小时",
  slots: [],
  roles: [],
  tools: [],
  interests: [],
  effort: "希望了解",
  bio: "",
  matchConsent: false,
  contactConsent: false,
  privacyConsent: false,
};
const projects = [
  {
    tag: "01. 嵌入式与智能硬件",
    title: "让硬件，学会感知。",
    name: "嵌入式与智能硬件",
    text: "从传感器到边缘设备，连接真实世界里的信号。用一次动手实践，把电路、代码与想法组合起来。",
    tools: ["传感器", "单片机", "边缘计算"],
    Icon: Cpu,
  },
  {
    tag: "02. AI 与物联网应用",
    title: "让数据，产生行动。",
    name: "AI 与物联网应用",
    text: "探索视觉识别、语音交互与智能应用。让算法走出屏幕，在一个可以运行的原型中验证价值。",
    tools: ["计算机视觉", "AI 应用", "系统集成"],
    Icon: Network,
  },
  {
    tag: "03. 学生自主项目组",
    title: "让好奇，有处落地。",
    name: "学生自主项目组",
    text: "带着问题找到伙伴，学生担任项目负责人。在讨论、迭代与展示中，做出属于团队的作品。",
    tools: ["自主选题", "项目协作", "竞赛实践"],
    Icon: Lightbulb,
  },
];
function Selection({
  label,
  values,
  selected,
  onChange,
}: {
  label: string;
  values: string[];
  selected: string[];
  onChange: (x: string[]) => void;
}) {
  return (
    <fieldset className="ic-selections">
      <legend>
        {label}
        <b>*</b>
      </legend>
      <div>
        {values.map((v) => (
          <label className={selected.includes(v) ? "chosen" : ""} key={v}>
            <input
              type="checkbox"
              checked={selected.includes(v)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...selected, v]
                    : selected.filter((x) => x !== v),
                )
              }
            />
            {v}
            {selected.includes(v) && <Check size={13} />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
type AssessmentRun = { id: string; questions: ReturnType<typeof publicQuestion>[] };

export default function Club() {
  const [preferMcm, setPreferMcm] = useState(false);
  const [competitionCategory, setCompetitionCategory] = useState("all");
  const [eventSearch, setEventSearch] = useState("");
  const [loginReturn, setLoginReturn] = useState("member");
  const [view, setView] = useState("home"),
    [botPrompt, setBotPrompt] = useState(""),
    [menu, setMenu] = useState(false),
    [me, setMe] = useState<any>({ authenticated: false, profile: null }),
    [publicData, setPublicData] = useState<any>({ notices: [] }),
    [profile, setProfile] = useState<Profile>(emptyProfile),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [admin, setAdmin] = useState(false),
    [quiz, setQuiz] = useState<AssessmentRun | null>(null),
    [answers, setAnswers] = useState<Record<string, number>>({}),
    [step, setStep] = useState(0),
    [notice, setNotice] = useState<any>(null),
    [project, setProject] = useState<any>(null),
    [filter, setFilter] = useState("all"),
    [memberTab, setMemberTab] = useState("overview"),
    [confirm, setConfirm] = useState<any>(null);
  const visibleNotices = publicData.notices.filter((n: any) => n.kind !== "competition" || me.authenticated || admin);
  const competitionNotices = visibleNotices.filter((n: any) => n.kind === "competition");
  const baseEventNotices = filter === "competition"
    ? sortCompetitionNotices(competitionNotices.filter((n: any) => competitionCategory === "all" || competitionTags(n).includes(competitionCategory as any)))
    : visibleNotices.filter((n: any) => filter === "all" || n.kind === filter);
  const filteredEventNotices = searchClubNotices(baseEventNotices, eventSearch);
  const question = quiz?.questions[step];
  const visibility = useAssessmentVisibility(quiz?.id);
  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 4500);
  };
  const refreshMe = async () => {
    const d = await clubApi("me");
    setMe(d);
    if (d.profile || d.identity) setProfile({ ...(d.profile || emptyProfile), ...d.identity });
    return d;
  };
  const refreshPublic = async () => {
    setPublicData(await clubApi("public"));
  };
  useEffect(() => {
    const u = new URL(location.href);
    if (u.searchParams.has("survey")) {
      location.replace("/surveys" + u.search);
      return;
    }
    const hash = location.hash.slice(1);
    if (
      [
        "home",
"recruitment",
        "projects",
        "events",
        "join",
        "member",
        "matching",
        "teams",
        "activities",
        "admin",
        "login",
        "password",
      ].includes(hash)
    )
      setView(hash);
    refreshMe().catch((e) => setError(e.message));
    fetch("/api/auth", { credentials: "include" })
      .then((r) => r.json())
      .then((d: any) => setAdmin(!!d.admin))
      .catch(() => {});
    const pop = () => {
      setView(location.hash.slice(1) || "home");
      setMenu(false);
    };
    window.addEventListener("hashchange", pop);
    return () => window.removeEventListener("hashchange", pop);
  }, []);
  useEffect(() => {
    let active = true;
    clubApi("public").then(d => { if (active) setPublicData(d); })
      .catch(e => { if (active) setError(e.message); });
    if (!me.authenticated && !admin) setNotice((n: any) => n?.kind === "competition" ? null : n);
    return () => { active = false; };
  }, [me.authenticated, admin]);
  const navigate = (v: string) => {
    if (v === "login" && !["login", "password"].includes(view)) setLoginReturn(view === "home" ? "member" : view);
    if (v !== "matching") setPreferMcm(false);
    setView(v);
    location.hash = v;
    setMenu(false);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // 工程平台导航键盘支持
  useEffect(() => {
    if (!menu) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  const startQuiz = async () => {
    if (!me.authenticated) {
      navigate("join");
      return;
    }
    if (!me.profile) {
      navigate("join");
      return;
    }
    if (me.report) {
      navigate("member");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const q = await clubApi("assessment/start", "POST", {});
      setQuiz(q);
      setAnswers({});
      setStep(0);
    } catch (e: any) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const choose = async (target: string, choice: string) => {
    setBusy(true);
    try {
      await clubApi("choice", "POST", { target, choice });
      notify(
        choice === "interested"
          ? "已表达组队意愿，等待对方选择"
          : choice === "learn"
            ? "已记录进一步了解的意愿"
            : "已记录，本轮不再推荐该成员",
      );
    } catch (e: any) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const eventLabel = (n: any) =>
    ({
      activity: "活动报名",
      archive: "往期活动",
      competition: "竞赛通知",
      training: "培训活动",
      resource: "学习资料",
      team: "组队通知",
      notice: "社团公告",
    })[n.kind as "training" | "activity" | "archive" | "competition" | "notice" | "resource" | "team"];
  const reportCard = me.report && (
    <div className="ic-report">
      <div className="ic-report-heading">
        <span className="ic-kicker">YOUR THINKING SNAPSHOT</span>
        <span className="ic-tag">本次作答提示</span>
      </div>
      <h2>
        {me.report.directions.length
          ? "发现你思考问题的切入点。"
          : "用真实协作，继续认识自己。"}
      </h2>
      <p>{me.report.summary}</p>
      <div className="ic-report-directions">
        {me.report.directions.map((d: any) => (
          <div key={d.dimension}>
            <span className="ic-mini-icon">
              <Compass size={22} />
            </span>
            <h3>{d.name}</h3>
            <p>{d.description}</p>
          </div>
        ))}
      </div>
      {me.report.tasks.length > 0 && (
        <div className="ic-report-tasks">
          <span>可以尝试的任务</span>
          {me.report.tasks.map((x: string) => (
            <b key={x}>{x}</b>
          ))}
        </div>
      )}
      <div className="ic-report-note">
        <ShieldCheck size={18} />
        <span>{me.report.notice}</span>
      </div>
      <h4>下一次练习建议</h4>
      <p>{me.report.suggestion}</p>
      <button className="ic-button" onClick={() => navigate("matching")}>
        寻找互补的队友 <ArrowUpRight size={16} />
      </button>
    </div>
  );
  return (
    <div className="ic-site">
      <header className="ic-header">
        <a
          href="#home"
          className="ic-brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("home");
          }}
          aria-label="物联网社首页"
        >
          <IotClubLogo variant="light" height={36} />
          <span className="ic-brand-sep" aria-hidden="true" />
          <span className="ic-brand-wordmark">物联网社</span>
        </a>
        <nav id="ic-main-navigation" aria-label="主要导航" className={"ic-nav " + (menu ? "open" : "")}>
          {[
            ["home", "首页"],
            ["projects", "项目探索"],
            ["events", "活动与竞赛"],
            ["mcm", "美赛专区"],
            ["recruitment", "招新咨询"],
          ].map(([k, v]) => (
            <button
              className={
                view === k ||
                (k === "mcm" && ["teams", "matching"].includes(view)) ||
                (k === "events" && view === "activities")
                  ? "active"
                  : ""
              }
              aria-current={view === k ? "page" : undefined}
              onClick={() => navigate(k)}
              key={k}
            >
              {v}
            </button>
          ))}
          <a href="/surveys">
            问卷中心 <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        </nav>
        <div className="ic-header-actions">
          {(admin || me.contentEditor) && (
            <button
              type="button"
              className="ed-header-admin"
              onClick={() => navigate("admin")}
            >
              管理工作台
            </button>
          )}
          <button
            className="ed-header-cta"
            onClick={() => navigate(me.mustChange ? "password" : me.profile ? "member" : me.authenticated ? "join" : "login")}
          >
            {me.profile ? "我的工作台" : "成员工作台"}
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
          <button
            className="ic-menu"
            onClick={() => setMenu(!menu)}
            aria-label="切换导航"
            aria-expanded={menu}
            aria-controls="ic-main-navigation"
          >
            {menu ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>
      {menu && (
        <div
          className="ic-nav-backdrop"
          aria-hidden="true"
          onClick={() => setMenu(false)}
        />
      )}
      {view !== "home" && view !== "projects" && <div className="ic-view-bar" aria-label="当前位置"><button onClick={() => navigate("home")}>首页</button><span aria-hidden="true">/</span><strong>{({recruitment:"加入我们",projects:"项目探索",events:"活动与通知",teams:"组队",matching:"竞赛组队",activities:"活动报名",mcm:"美赛与组队",member:"我的工作台",admin:"管理工作台",join:"个人资料",login:"成员登录",password:"修改密码"} as Record<string,string>)[view] || "工作空间"}</strong><span>IOT CLUB / WORKSPACE</span></div>}

      {((me.mustChange && ["login", "join", "member", "matching", "password"].includes(view)) ||
        (view === "password" && me.authenticated && me.authMode === "password") ||
        view === "login" || (view === "password" && !me.authenticated)) && (
        <MemberAccess
          key={me.authenticated && (me.mustChange || view === "password") ? "change" : "login"}
          change={me.authenticated && (me.mustChange || view === "password")}
          forced={!!me.mustChange}
          onAdmin={() => navigate("admin")}
          onLogin={async () => {
            const signedIn = await refreshMe();
            if (typeof signedIn.isAdmin === "boolean") {
              setAdmin(signedIn.isAdmin);
            } else {
              fetch("/api/auth", { credentials: "include" })
                .then((r) => r.json())
                .then((d: any) => setAdmin(!!d.admin))
                .catch(() => {});
            }
            navigate(signedIn.mustChange ? "password" : signedIn.profile ? loginReturn : "join");
          }}
          onChanged={() => {
            setMe({ authenticated: false, authMode: "password", profile: null });
            setProfile(emptyProfile);
            setAdmin(false);
            navigate("login");
            notify("密码已修改，请使用新密码登录。");
          }}
        />
      )}

      {view === "home" && (
        <EditorialHome
          visibleNotices={visibleNotices}
          projects={projects}
          me={me}
          eventLabel={eventLabel}
          onNavigate={navigate}
          onOpenNotice={(n) => setNotice(n)}
          onOpenProject={(p) => setProject(p)}
          onSetFilter={(f) => setFilter(f)}
          onAskBot={(q) => {
            setBotPrompt(q);
            navigate("recruitment");
          }}
        />
      )}
      {view === "teams" && (
        <section className="ic-section">
          <div className="ic-section-title">
            <div>
              <span className="ic-kicker">TEAM UP</span>
              <h1>竞赛组队</h1>
              <p>测评结果保留在「我的工作台」。如果你想参加竞赛组队，可以选择对应项目。</p>
            </div>
          </div>
          <div className="ic-teams-actions">
            <button className="ic-button" onClick={() => navigate("matching")}>
              美赛组队 <ArrowRight size={16} />
            </button>
            <button className="ic-button light" onClick={() => navigate("mcm")}>
              美赛培训与咨询
            </button>
          </div>
        </section>
      )}
      {view === "activities" && (
        <section className="ic-section">
          <div className="ic-section-title">
            <div>
              <span className="ic-kicker">ACTIVITIES</span>
              <h1>活动报名</h1>
              <p>查看当前开放报名的社团工作坊、技术分享与培训活动。</p>
            </div>
          </div>
          <div className="ic-notice-list">
            {visibleNotices.filter((n: any) => ["activity", "training"].includes(n.kind)).map((n: any) => (
              <button className="ic-event-card" key={n.id} onClick={() => setNotice(n)}>
                <h2>{n.title}</h2>
                <p>{n.content.slice(0, 150)}</p>
              </button>
            ))}
            {!visibleNotices.some((n: any) => ["activity", "training"].includes(n.kind)) && (
              <div className="ic-empty-panel">
                <CalendarDays size={32} />
                <h2>暂无开放报名的活动</h2>
                <p>新的工作坊与培训安排发布后将第一时间在这里开放报名，你可以先浏览全部活动与通知。</p>
                <button className="ic-button light" onClick={() => navigate("events")}>
                  查看活动与通知
                </button>
              </div>
            )}
          </div>
        </section>
      )}
      {view === "projects" && (
        <ProjectsExploration
          me={me}
          admin={admin}
          onNavigate={navigate}
          onAskBot={(question) => {
            setBotPrompt(question);
            navigate("recruitment");
          }}
          notify={notify}
        />
      )}
      {view === "events" && (
        <section className="ic-section">
          <div className="ic-section-title">
            <div>
              <span className="ic-kicker">CLUB BULLETIN</span>
              <h1>活动、消息，与新的可能。</h1>
              <p>由主办方统一发布培训安排、组队通知、学习资料和社团动态。</p>
            </div>
          </div>
          <div className="ic-event-tabs">
            {[
              ["all", "全部内容"],
              ["activity", "活动报名"],
              ["archive", "往期活动"],
              ["competition", "竞赛通知"],
              ["training", "培训活动"],
              ["notice", "社团公告"],
              ["resource", "学习资料"],
              ["team", "组队通知"],
            ].map(([k, v]) => (
              <button
                key={k}
                className={filter === k ? "active" : ""}
                onClick={() => { setFilter(k); setEventSearch(""); }}
              >
                {v}
              </button>
            ))}
          </div>
          {filter === "competition" && (me.authenticated || admin) && (
            <CompetitionCategoryFilter notices={competitionNotices} selected={competitionCategory} onChange={setCompetitionCategory} />
          )}
          {filter === "competition" && (me.authenticated || admin) && (
            <p className="ic-callout">按近期关键节点从早到晚排列；已过节点置后，日期未确认的放在最后。预计月份与确切日期分别标明。难度为社团参考评估：1 基础、2 较易、3 中等、4 较高、5 高；区间表示赛道差异，不代表获奖概率。</p>
          )}
          {filter === "competition" && !me.authenticated && !admin && (
            <div className="ic-panel">
              <h2>登录后查看竞赛信息</h2>
              <p>竞赛安排、参赛要求和官方报名入口仅对已登录用户展示。</p>
              <button className="ic-button" onClick={() => navigate("login")}>成员登录</button>
            </div>
          )}
          {(filter !== "competition" || me.authenticated || admin) && <div className="ic-event-tools"><label><span aria-hidden="true">搜索</span><input type="search" value={eventSearch} onChange={e => setEventSearch(e.target.value)} aria-label="搜索当前分类的通知" placeholder={filter === "competition" ? "搜索比赛名称、关键词或方向…" : "搜索活动、通知或关键词…"}/></label><span role="status" aria-live="polite">找到 {filteredEventNotices.length} 条内容</span>{(eventSearch || competitionCategory !== "all") && <button onClick={() => { setEventSearch(""); setCompetitionCategory("all"); }}>清除筛选</button>}</div>}
          <div className="ic-notice-list">
            {filteredEventNotices.map((n: any) => (
                <button
                  className="ic-event-card"
                  key={n.id}
                  onClick={() => setNotice(n)}
                >
                  <span className="ic-tag">{eventLabel(n)}</span>
                  {n.kind === "competition" && <CompetitionTags notice={n} />} 
                  {n.kind === "competition" && <span className="ic-tag" title={competitionInfo(n)?.difficultyReason}>难度参考：{competitionInfo(n)?.difficulty ? competitionInfo(n)?.difficulty + "/5" : "待评估"}</span>}
                  <h2>
                    {n.title}
                    <ArrowUpRight size={21} />
                  </h2>
                  <p>
                    {n.content.slice(0, 180)}
                    {n.content.length > 180 ? "…" : ""}
                  </p>
                  <div>
                    <span>
                      <CalendarDays size={14} />
                      {n.kind === "competition" ? competitionDateLabel(n) : n.event_at
                        ? new Date(n.event_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })
                        : new Date(n.created_at).toLocaleDateString("zh-CN")}
                    </span>
                    {n.location && n.kind !== "competition" && (
                      <span>
                        <MapPin size={14} />
                        {n.location}
                      </span>
                    )}
                  </div>
                </button>
              ))}
          </div>
          {(filter !== "competition" || me.authenticated || admin) && !filteredEventNotices.length && (
            <div className="ic-empty">
              <Bell size={34} />
              <h3>{eventSearch ? "没有找到相关内容" : filter === "competition" ? "这个类别暂无竞赛" : "这里暂未发布内容"}</h3>
              {filter === "competition" && <button className="ic-button light" onClick={() => { setCompetitionCategory("all"); setEventSearch(""); }}>查看全部竞赛</button>}
              {(eventSearch || filter === "competition") ? <p>试试其他关键词或类别，也可以清除筛选。</p> : <>
                <p>这一分类暂未发布内容，可以先登记兴趣，或到问卷中心分享学习需求。</p>
                <a href="/surveys" className="ic-button light">前往问卷中心 <ArrowUpRight size={16} /></a>
              </>}
            </div>
          )}
        </section>
      )}
      {me.authenticated && !me.mustChange && !me.report && !["join", "admin"].includes(view) && (
        <section className="ic-section" aria-labelledby="assessment-required">
          <div className="ic-panel">
            <h2 id="assessment-required">成员必做 · 逻辑测评</h2>
            <p>{me.profile ? "完成一次逻辑测评后，即可参加竞赛组队、报名活动和登记项目。" : "先完成个人资料登记，再参加逻辑测评。"}</p>
            <button className="ic-button" disabled={busy} onClick={startQuiz}>
              {me.profile ? "开始 / 继续逻辑测评" : "完成个人资料登记"}
            </button>
          </div>
        </section>
      )}
      {view === "join" && !me.mustChange && (
        <section className="ic-section ic-registration">
          <div className="ic-registration-intro">
            <span className="ic-kicker">MEET YOUR NEXT TEAM</span>
            <h1>{me.profile ? "更新你的个人资料。" : "从认识你开始。"}</h1>
            <p>
              保留基础信息，了解你的兴趣与投入计划。
              <br />
              登录成员账号后可参与竞赛组队。
            </p>
            <div className="ic-registration-steps">
              {[
                ["01", "登记信息", "告诉我们你是谁，以及你的兴趣方向。"],
                ["02", "认识自己", "每类随机抽两道，共十道选择题。"],
                ["03", "找到伙伴", "能力互补、时间相近，双方选择。"],
              ].map(([n, t, d]) => (
                <div key={n}>
                  <b>{n}</b>
                  <span>
                    <strong>{t}</strong>
                    <small>{d}</small>
                  </span>
                </div>
              ))}
            </div>
            <div className="ic-private-note">
              <ShieldCheck size={25} />
              <h3>你的信息，分层保护。</h3>
              <p>
                公开候选页仅展示昵称、专业年级、方向、经验和时间。真实姓名、学号与私人联系方式不公开。互相感兴趣且双方均同意后，才交换联系方式。
              </p>
              <p>十题测评只辅助了解思考方式，不评定智商，不作为淘汰依据。</p>
            </div>
            {!me.authenticated &&
              (me.authMode === "password" ? (
                <button
                  className="ic-button"
                  onClick={() =>
                    navigate("login")
                  }
                >
                  <LogIn size={16} />
                  前往成员登录
                </button>
              ) : (
                <a
                  className="ic-button"
                  href="/signin-with-chatgpt?return_to=/%23join"
                  target="_top"
                >
                  <LogIn size={16} />
                  先通过 ChatGPT 登录
                </a>
              ))}
          </div>
          <form
            className="ic-registration-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!me.authenticated) {
                setError("请先登录，以便安全保存和再次访问你的资料。");
                if (me.authMode === "password")
                  navigate("login");
                return;
              }
              setBusy(true);
              setError("");
              try {
                await clubApi("profile", "PUT", profile);
                await refreshMe();
                notify("资料已保存");
                navigate("member");
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="ic-form-heading">
              <h2>基本信息</h2>
              <span>标有 * 的字段为必填</span>
            </div>
            <div className="ic-form-grid">
              {[
                ["nickname", "公开昵称", "例如：一个爱动手的人"],
                ["realName", "真实姓名", "仅主办方可见"],
                ["studentId", "学号", "仅主办方可见"],
                ["major", "专业", "例如：物联网工程"],
                ["college", "学院", "所在学院"],
                ["wechat", "微信号", "请输入微信号"],
                ["email", "邮箱", "请输入常用邮箱"],
              ].map(([k, l, ph]) => (
                <label key={k}>
                  {l}
                  <b>*</b>
                  <input
                    required
                    maxLength={
                      k === "nickname" ? 24 : k === "email" ? 254 : 60
                    }
                    readOnly={!!me.identity && ["realName", "studentId"].includes(k)}
                    type={k === "email" ? "email" : "text"}
                    value={(profile as any)[k] ?? ""}
                    placeholder={ph}
                    onChange={(e) =>
                      setProfile({ ...profile, [k]: e.target.value })
                    }
                  />
                </label>
              ))}
              <label>
                年级<b>*</b>
                <select
                  value={profile.grade}
                  onChange={(e) =>
                    setProfile({ ...profile, grade: e.target.value })
                  }
                >
                  {["大一", "大二", "大三", "大四", "研究生", "其他"].map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                校区<b>*</b>
                <select
                  required
                  value={profile.campus ?? ""}
                  onChange={(e) => setProfile({ ...profile, campus: e.target.value as Profile["campus"] })}
                >
                  <option value="" disabled>请选择校区</option>
                  {campuses.map((campus) => <option key={campus}>{campus}</option>)}
                </select>
              </label>
            </div>
            <div className="ic-form-heading">
              <h2>投入计划与兴趣</h2>
              <span>此信息用于辅助协作</span>
            </div>
            <div className="ic-form-grid">
              <label>
                每周可投入时间
                <select
                  value={profile.hours}
                  onChange={(e) =>
                    setProfile({ ...profile, hours: e.target.value })
                  }
                >
                  {["每周 1–3 小时", "每周 4–8 小时", "每周 9 小时以上"].map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                参赛意愿
                <select
                  value={profile.effort}
                  onChange={(e) =>
                    setProfile({ ...profile, effort: e.target.value })
                  }
                >
                  {efforts.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <Selection
              label="常用沟通时间"
              values={slots}
              selected={profile.slots}
              onChange={(slots) => setProfile({ ...profile, slots })}
            />
            <Selection
              label="擅长或愿意尝试的方向"
              values={roles}
              selected={profile.roles}
              onChange={(roles) => setProfile({ ...profile, roles })}
            />
            <Selection
              label="工具经验（暂无经验也欢迎）"
              values={tools}
              selected={profile.tools}
              onChange={(tools) => setProfile({ ...profile, tools })}
            />
            <Selection
              label="感兴趣的题目领域"
              values={interests}
              selected={profile.interests}
              onChange={(interests) => setProfile({ ...profile, interests })}
            />
            <label>
              一句话介绍自己
              <textarea
                rows={3}
                maxLength={250}
                value={profile.bio}
                placeholder="公开简介：你的协作期待与项目兴趣，请勿填写姓名、学号或联系方式。"
                onChange={(e) =>
                  setProfile({ ...profile, bio: e.target.value })
                }
              />
            </label>
            <div className="ic-consents">
              <label className="ic-check">
                <input
                  type="checkbox"
                  checked={profile.matchConsent}
                  onChange={(e) =>
                    setProfile({ ...profile, matchConsent: e.target.checked })
                  }
                />
                我愿意参加主办方的美赛队友推荐与匹配
              </label>
              <label className="ic-check">
                <input
                  type="checkbox"
                  checked={profile.contactConsent}
                  onChange={(e) =>
                    setProfile({ ...profile, contactConsent: e.target.checked })
                  }
                />
                我同意与互相感兴趣且同意交换的成员，或已经确认组队且同意交换的队友，分享我填写的联系方式
              </label>
              <label className="ic-check">
                <input
                  type="checkbox"
                  required
                  checked={profile.privacyConsent}
                  onChange={(e) =>
                    setProfile({ ...profile, privacyConsent: e.target.checked })
                  }
                />
                我已阅读信息使用说明：资料用于社团活动与组队协调，测评仅辅助了解思考方式；可联系主办方归档或匿名化资料。*
              </label>
            </div>
            {error && (
              <div className="ic-callout error" role="alert">
                {error}
              </div>
            )}
            <div className="ic-form-submit">
              <span>
                <ShieldCheck size={15} />
                姓名和学号不在候选页公开
              </span>
              <button className="ic-button" disabled={busy}>
                {busy ? "正在保存…" : "保存并进入成员工作台"}
                <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </section>
      )}
      {view === "member" && !me.mustChange && (
        <section className="ic-section">
          <div className="ic-section-title">
            <div>
              <span className="ic-kicker">MY CLUB WORKSPACE</span>
              <h1>
                {me.profile
                  ? "你好，" + me.profile.nickname + "。"
                  : "你的下一步，从登记开始。"}
              </h1>
              <p>
                {me.profile
                  ? "保留自己的节奏，找到适合的协作方式。"
                  : "登录并完成基本信息登记，即可保存测评与组队进度。"}
              </p>
            </div>
            <button
              className="ic-button light"
              onClick={() => navigate("join")}
            >
              编辑个人资料 <Settings2 size={16} />
            </button>
          </div>
          {!me.profile ? (
            <div className="ic-empty">
              <Compass size={38} />
              <h3>先让我们认识你。</h3>
              <button className="ic-button" onClick={() => navigate("join")}>
                完成信息登记 <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <>
              <div className="ic-member-steps">
                {[
                  ["资料登记", true],
                  ["十题测评", !!me.report],
                  ["双向选择", !!me.team],
                  ["队伍确认", me.team?.status === "approved"],
                ].map(([label, complete], i) => (
                  <div key={String(label)} className={complete ? "done" : ""}>
                    <span>
                      {complete ? (
                        <Check size={17} />
                      ) : (
                        String(i + 1).padStart(2, "0")
                      )}
                    </span>
                    <b>{label}</b>
                  </div>
                ))}
              </div>
              <div className="ic-event-tabs">
                {[
                  ["overview", "我的能力画像"],
                  ["team", "我的队伍"],
                  ["notices", "活动与通知"],
                ].map(([k, v]) => (
                  <button
                    className={memberTab === k ? "active" : ""}
                    onClick={() => setMemberTab(k)}
                    key={k}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {memberTab === "overview" &&
                (me.report ? (
                  reportCard
                ) : (
                  <div className="ic-assessment-intro">
                    <div>
                      <span className="ic-kicker">
                        REASONING ASSESSMENT
                      </span>
                      <h2>
                        不考公式，
                        <br />
                        看看你如何面对新问题。
                      </h2>
                      <p>
                        从 100 道题中按五类各随机抽两道。题目涵盖逻辑推理、数字规律、图形矩阵、空间想象和综合推理。
                      </p>
                      <div className="ic-mcm-points">
                        <span>
                          <Check size={14} />
                          答题后仅展示方向提示
                        </span>
                        <span>
                          <Check size={14} />
                          已发出题目固定，刷新不换题
                        </span>
                      </div>
                      <p className="ic-fine">答题期间，页面切到后台的次数与大致时长会记录，供主办方人工复核。返回页面时会有提示。</p>
                      <button
                        className="ic-button"
                        disabled={busy}
                        onClick={startQuiz}
                      >
                        开始 / 继续测评 <ArrowUpRight size={17} />
                      </button>
                    </div>
                    <div className="ic-assessment-mark">
                      <span>10</span>
                      <b>
                        THINKING
                        <br />
                        PERSPECTIVES.
                      </b>
                    </div>
                  </div>
                ))}
              {memberTab === "team" &&
                (!me.team ? (
                  <div className="ic-empty">
                    <Users size={36} />
                    <h3>查看竞赛组队</h3>
                    <p>
                      进入比赛后选择队伍人数，即可开始匹配。
                    </p>
                    <button
                      className="ic-button"
                      onClick={() => navigate("matching")}
                    >
                      寻找候选队友 <ArrowUpRight size={16} />
                    </button>
                  </div>
                ) : (
                  <div className="ic-panel ic-my-team">
                    <span className="ic-tag">
                      {{
                        proposed: "等待三人逐一确认",
                        pending: "已全员确认，等待主办方审核",
                        approved: "主办方已审核通过",
                      }[me.team.status as "proposed"] || me.team.status}
                    </span>
                    <h2>{me.team.name}</h2>
                    <p>
                      {me.team.note ||
                        "请先了解伙伴的投入计划，再决定是否加入。"}
                    </p>
                    {me.team.members.map((m: any) => (
                      <div className="ic-team-person" key={m.id}>
                        <span className="ic-person-avatar">
                          {m.nickname.slice(0, 1)}
                        </span>
                        <div>
                          <h3>
                            {m.nickname}
                            {m.id === me.memberId ? "（你）" : ""}
                          </h3>
                          <p>
                            {m.major} · {m.grade} · {m.roles.join("、")}
                          </p>
                        </div>
                        <span className="ic-tag">
                          {me.team.confirmations.includes(m.id)
                            ? "本人已确认"
                            : "等待确认"}
                        </span>
                        {m.id !== me.memberId && (
                          <button
                            className="ic-text-link"
                            disabled={busy}
                            onClick={() => choose(m.id, "interested")}
                          >
                            同意与其建立联系
                          </button>
                        )}
                      </div>
                    ))}
                    {me.team.status === "proposed" &&
                      !me.team.confirmations.includes(me.memberId) && (
                        <div className="ic-action-row">
                          <button
                            className="ic-button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await clubApi("team/confirm", "POST", {
                                  accept: true,
                                });
                                await refreshMe();
                                notify("已记录你的本人确认");
                              } catch (e: any) {
                                notify(e.message);
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            我确认加入这支队伍 <Check size={16} />
                          </button>
                          <button
                            className="ic-button light"
                            onClick={() =>
                              setConfirm({
                                title: "暂不加入这支队伍？",
                                text: "当前建议队伍将解除，三位成员可重新匹配。",
                                run: async () => {
                                  await clubApi("team/confirm", "POST", {
                                    accept: false,
                                  });
                                  await refreshMe();
                                },
                              })
                            }
                          >
                            暂不接受
                          </button>
                        </div>
                      )}
                    <p className="ic-fine">
                      本人确认不代替主办方审核。联系方式仍仅在双方选择建立联系、且双方均同意交换后开放。
                    </p>
                    <button
                      className="ic-text-link"
                      onClick={() => navigate("matching")}
                    >
                      查看已建立的双向联系 <ArrowRight size={16} />
                    </button>
                  </div>
                ))}
              {memberTab === "notices" && (
                <div className="ic-notice-list">
                  {visibleNotices.map((n: any) => (
                    <button
                      className="ic-event-card"
                      key={n.id}
                      onClick={() => setNotice(n)}
                    >
                      <span className="ic-tag">{eventLabel(n)}</span>
                  {n.kind === "competition" && <span className="ic-tag" title={competitionInfo(n)?.difficultyReason}>难度参考：{competitionInfo(n)?.difficulty ? competitionInfo(n)?.difficulty + "/5" : "待评估"}</span>}
                      <h3>
                        {n.title}
                        <ArrowUpRight size={17} />
                      </h3>
                      <p>{n.content.slice(0, 150)}</p>
                      {me.events?.includes(n.id) && (
                        <span className="ic-tag">已登记参与</span>
                      )}
                    </button>
                  ))}
                  {!visibleNotices.length && (
                    <div className="ic-empty">主办方尚未发布通知。</div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}
      {view === "matching" && !me.mustChange && (!me.authenticated || me.report) && (
        <CompetitionMatching
          preferredCompetition={preferMcm ? "mcm" : undefined}
          authenticated={me.authenticated}
          onLogin={() => navigate("login")}
          onEditProfile={() => navigate("join")}
        />
      )}
      {view === "mcm" && <McmHub authenticated={!!(me.authenticated || admin)} onLogin={() => navigate("login")} onMatch={() => { setPreferMcm(true); navigate("matching"); }} />}
      {view === "recruitment" && (
        <RecruitmentBot
          initialQuestion={botPrompt}
          onInitialQuestionConsumed={() => setBotPrompt("")}
        />
      )}
      {view === "admin" &&
        (admin || me.contentEditor ? (
          <ClubAdmin key={admin ? "admin" : "editor"} contentOnly={!admin} onBack={() => { navigate("home"); refreshPublic().catch(() => {}); }} notify={notify} />
        ) : (
          <section className="ic-section">
            <div className="ic-empty">
              <ShieldCheck size={40} />
              <h2>主办方工作台</h2>
              <p>内容编辑人员请先使用自己的成员账号登录。</p>
              <button className="ic-button light" onClick={() => navigate("login")}>成员登录</button>
              <a className="ic-button" href="/surveys">
                前往管理员登录 <ArrowUpRight size={16} />
              </a>
              <button
                className="ic-text-link"
                onClick={async () => {
                  const r = await fetch("/api/auth", { credentials: "include" });
                  const d: any = await r.json();
                  setAdmin(!!d.admin);
                  if (!d.admin) notify("尚未检测到管理员会话");
                }}
              >
                我已登录，重新检测
              </button>
            </div>
          </section>
        ))}
      <footer className="ic-footer">
        <div className="ic-footer-top">
          <div>
            <a className="ic-brand" href="#home" onClick={(e) => { e.preventDefault(); navigate("home"); }}>
              <IotClubLogo variant="light" height={34} />
              <span className="ic-brand-sep" aria-hidden="true" />
              <span className="ic-brand-wordmark">物联网社</span>
            </a>
            <p>连接想法，一起造出真实作品。</p>
          </div>
          <div>
            <span>探索社团</span>
            <button onClick={() => navigate("projects")}>项目探索</button>
            <button onClick={() => navigate("events")}>活动与通知</button>
            <button onClick={() => navigate("join")}>加入我们</button>
            <button onClick={() => navigate("recruitment")}>招新 BOT</button>
          </div>
          <div>
            <span>成员服务</span>
            <button onClick={() => navigate("member")}>我的工作台</button>
            <button onClick={() => navigate("teams")}>组队</button>
            <button onClick={() => navigate("activities")}>活动报名</button>
            <a href="/surveys">问卷中心</a>
          </div>
          <div>
            <span>共同约定</span>
            <button
              onClick={() =>
                setNotice({
                  title: "隐私与信息使用说明",
                  kind: "notice",
                  content:
                    "我们仅收集社团活动、能力方向了解和组队协调所需的信息。真实姓名、学号与私人联系方式不向其他学生直接展示；候选页只展示昵称、专业年级、能力方向、工具经验、投入时间、参赛意愿与简短介绍。双方互相选择“感兴趣”且均同意交换后，才开放联系方式。\n\n每轮测评包含十道原创推理题，不用于评定智商或筛选淘汰，不显示总分、具体分数、排名或其他学生的完整报告。少量题目仅提供本次作答线索，结果需结合兴趣与真实协作理解。\n\n答题期间会记录页面切到后台的次数与大致时长，供主办方人工复核。主办方可以在授权范围内查看报名资料、测评记录与匹配状态，以便处理异常、组织培训和协调队伍。活动结束后应按学校与社团要求归档、匿名化或删除数据。你可通过主办方发布的正式联络渠道申请处理资料。在正式收集信息前，主办方应补充活动负责人、联络渠道和具体保留期限。",
                })
              }
            >
              隐私与信息使用
            </button>
            <button onClick={() => navigate("admin")}>主办方入口</button>
            {me.authenticated && me.authMode === "password" && (
              <button onClick={() => navigate("password")}>修改密码</button>
            )}

            {me.authenticated &&
              (me.authMode === "password" ? (
                <button
                  onClick={async () => {
                    await clubApi("account", "DELETE");
                    setMe({
                      authenticated: false,
                      authMode: "password",
                      profile: null,
                    });
                    setProfile(emptyProfile);
                    setAdmin(false);
                    navigate("home");
                    notify("已退出成员账号");
                  }}
                >
                  退出成员账号
                </button>
              ) : (
                <a href="/signout-with-chatgpt?return_to=/" target="_top">
                  退出成员账号
                </a>
              ))}
            <span className="ic-footer-caption">MAKE IT REAL, TOGETHER.</span>
          </div>
        </div>
        <div className="ic-footer-bottom">
          <span>
            © {new Date().getFullYear()} IOT COMPETE CLUB · 西交利物浦大学太仓 ·
            物联网社
          </span>
          <span>
            从一个想法，到更多可能。
            <ArrowUpRight size={13} />
          </span>
        </div>
      </footer>
      {toast && (
        <div className="ic-toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
      {quiz && question && (
        <div className="ic-overlay">
          <div className="ic-modal ic-quiz-modal">
            <div className="ic-modal-head">
              <span className="ic-kicker">
                THINKING SNAPSHOT / {String(step + 1).padStart(2, "0")} OF {quiz.questions.length}
              </span>
              <button onClick={() => setQuiz(null)} aria-label="关闭测评">
                <X size={21} />
              </button>
            </div>
            <div className="ic-quiz-progress">
              {quiz.questions.map((q, i) => (
                <button
                  key={q.id}
                  className={
                    step === i
                      ? "active"
                      : answers[q.id] !== undefined
                        ? "done"
                        : ""
                  }
                  onClick={() => setStep(i)}
                  aria-label={`查看第${i + 1}题，${assessmentCategoryNames[q.dimension]}`}
                  aria-current={step === i ? "step" : undefined}
                >
                  <span>
                    {answers[q.id] !== undefined ? <Check size={13} /> : i + 1}
                  </span>
                </button>
              ))}
            </div>
            <span className="ic-tag">
              {assessmentCategoryNames[question.dimension]}
            </span>
            <h2>{question.title}</h2>
            {question.context && (
              <pre className="ic-question-context">
                {question.context}
              </pre>
            )}
            {question.illustration && (
              <img className="ic-assessment-image" src={assessmentImage(question.id)} alt="本题图示" />
            )}
            <div className={"ic-quiz-options" + (question.illustratedOptions ? " illustrated" : "")}>
              {question.options.map((o: string, i: number) => (
                <label
                  className={
                    answers[question.id] === i ? "chosen" : ""
                  }
                  key={i}
                >
                  <input
                    type="radio"
                    name={question.id}
                    checked={answers[question.id] === i}
                    onChange={() =>
                      setAnswers({ ...answers, [question.id]: i })
                    }
                  />
                  <span className="ic-quiz-option-letter" aria-hidden="true">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {question.illustratedOptions ? (
                    <img className="ic-assessment-choice" src={assessmentImage(question.id, i)} alt={o} />
                  ) : (
                    <span className="ic-quiz-option-text">{o}</span>
                  )}
                  {answers[question.id] === i && (
                    <Check size={17} />
                  )}
                </label>
              ))}
            </div>
            <p className="ic-fine">
              不考专业知识，请按你的理解选择最符合题意的一项。关闭后题目保留，未提交的选项不会保存。
            </p>
            {error && (
              <div className="ic-callout error" role="alert">
                {error}
              </div>
            )}
            {visibility.notice && <p className="ic-callout" role="status">{visibility.notice}</p>}
            <div className="ic-quiz-footer">
              <button
                className="ic-button light"
                disabled={step === 0 || busy}
                onClick={() => setStep(step - 1)}
              >
                <ArrowLeft size={15} />
                上一题
              </button>
              <span>已选 {Object.keys(answers).length} / {quiz.questions.length} 题</span>
              {step < quiz.questions.length - 1 ? (
                <button
                  className="ic-button"
                  disabled={answers[question.id] === undefined}
                  onClick={() => setStep(step + 1)}
                >
                  下一题 <ArrowRight size={16} />
                </button>
              ) : (
                <button
                  className="ic-button"
                  disabled={busy || Object.keys(answers).length !== quiz.questions.length}
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      await visibility.flush();
                      await clubApi("assessment/submit", "POST", {
                        id: quiz.id,
                        answers,
                      });
                      await refreshMe();
                      setQuiz(null);
                      setMemberTab("overview");
                      navigate("member");
                      notify("已生成你的本次能力方向提示");
                    } catch (e: any) {
                      setError(e.message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? "正在生成…" : "提交并查看画像"}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {notice && (
        <div className="ic-overlay">
          <div className="ic-modal ic-notice-modal">
            <div className="ic-modal-head">
              <span className="ic-tag">{eventLabel(notice)}</span>
              <button onClick={() => setNotice(null)} aria-label="关闭通知">
                <X size={21} />
              </button>
            </div>
            <h2>{notice.title}</h2>
            {notice.kind === "competition" && <CompetitionTags notice={notice} />}
            {notice.event_at && (
              <p className="ic-fine">
                <CalendarDays size={15} />
                {new Date(notice.event_at).toLocaleString("zh-CN", {
                  timeZone: "Asia/Shanghai",
                })}{" "}
                {notice.location || ""}
              </p>
            )}
            <div className="ic-prewrap ic-notice-content">{notice.content.split(/(https?:\/\/[^\s]+)/g).map((part: string, i: number) => /^https?:\/\//.test(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part)}</div>
            {notice.photo && <img src={notice.photo} alt={notice.title + "现场照片"} style={{ width: "100%", maxHeight: "24rem", objectFit: "contain" }} />}
            {["training", "activity"].includes(notice.kind) && notice.id && (
              <button
                className="ic-button"
                disabled={busy || me.events?.includes(notice.id)}
                onClick={async () => {
                  if (!me.profile) {
                    setNotice(null);
                    navigate("join");
                    return;
                  }
                  setBusy(true);
                  try {
                    await clubApi("attendance", "POST", {
                      noticeId: notice.id,
                    });
                    await refreshMe();
                    await refreshPublic();
                    notify("已记录你的活动参与登记");
                  } catch (e: any) {
                    notify(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {me.events?.includes(notice.id)
                  ? "已登记参与"
                  : "报名参加这场活动"}
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      )}
      {project && (
        <div className="ic-overlay">
          <div className="ic-modal">
            <div className="ic-modal-head">
              <span className="ic-kicker">{project.tag}</span>
              <button
                onClick={() => setProject(null)}
                aria-label="关闭项目介绍"
              >
                <X />
              </button>
            </div>
            <span className="ic-project-modal-icon">
              <project.Icon size={43} />
            </span>
            <h2>{project.title}</h2>
            <h3>{project.name}</h3>
            <p>{project.text}</p>
            <p>
              这是社团的项目探索方向。无论你已有经验，还是第一次接触，都可以先登记兴趣、可投入时间与希望尝试的任务。具体项目与招募安排以主办方发布为准。
            </p>
            <div className="ic-project-tags">
              {project.tools.map((x: string) => (
                <span key={x}>{x}</span>
              ))}
            </div>
            <button
              className="ic-button"
              onClick={() => {
                setProject(null);
                navigate("join");
              }}
            >
              登记我的兴趣 <ArrowUpRight size={16} />
            </button>
          </div>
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
                  setBusy(true);
                  try {
                    await confirm.run();
                    setConfirm(null);
                    notify("已保存你的选择");
                  } catch (e: any) {
                    notify(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
