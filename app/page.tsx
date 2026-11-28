"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import IotClubLogo from "./iot-logo";
import { searchClubNotices } from "./engineering-utils";
import { prefetchSurveysWorkspace } from "../lib/surveys-cache";

import { CompetitionTags } from "./competition-category-filter";
import { competitionTags } from "./competition-categories";

import { competitionInfo, competitionDateLabel, sortCompetitionNotices } from "./competition-guide";

import EditorialHome from "./editorial-home";
import GlobeDivePortal, { GlobePortalLaunch } from "./globe-dive-portal";
import type { BeaconId } from "./orbital-math";
import ProjectsExploration from "./projects-exploration";
import EventsHub from "./events-hub";
import { parseDifficultyLevel, parseNoticeSections } from "./events-utils";
import MemberAccess from "./member-access";
import RecruitmentBot from "./recruitment-bot";
import McmHub from "./mcm-hub";
import AssessmentQuizModal from "./assessment-quiz-modal";
import MemberWorkspace from "./member-workspace";
import { useAssessmentVisibility } from "./use-assessment-visibility";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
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
  const [competitionCategory, setCompetitionCategory] = useState("all");
  const [eventSearch, setEventSearch] = useState("");
  const [loginReturn, setLoginReturn] = useState("member");
  const [joinLeaving, setJoinLeaving] = useState(false);
  const [portalDive, setPortalDive] = useState<{
    launch: GlobePortalLaunch;
    phase: "diving" | "arriving";
  } | null>(null);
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
  const router = useRouter();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      router.prefetch("/surveys");
      prefetchSurveysWorkspace();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [router]);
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
        "mcm",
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
      const nextView = location.hash.slice(1) || "home";
      setView(nextView);
      setMenu(false);
      setPortalDive((prev) =>
        prev && prev.launch.target === nextView ? prev : null,
      );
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
  const navigate = (v: string, returnTo?: string) => {
    setPortalDive(null);
    if (v === "login") {
      if (returnTo) setLoginReturn(returnTo);
      else if (!["login", "password"].includes(view)) setLoginReturn(view === "home" ? "member" : view);
    }
    setView(v);
    setJoinLeaving(false);
    location.hash = v;
    setMenu(false);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const startPortalDive = useCallback((launch: GlobePortalLaunch) => {
    setPortalDive({ launch, phase: "diving" });
  }, []);
  const handlePortalSwapView = useCallback((target: BeaconId) => {
    setView(target);
    setJoinLeaving(false);
    location.hash = target;
    setMenu(false);
    setError("");
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    setPortalDive((prev) => (prev ? { ...prev, phase: "arriving" } : null));
  }, []);
  const handlePortalComplete = useCallback(() => {
    setPortalDive(null);
  }, []);
  const exitJoinToMember = () => {
    if (joinLeaving) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      navigate("member");
      return;
    }
    setJoinLeaving(true);
    window.setTimeout(() => {
      navigate("member");
    }, 150);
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
  return (
    <div
      className="ic-site"
      data-portal-arriving={portalDive?.phase === "arriving" ? "true" : undefined}
    >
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
          <Link
            href="/surveys"
            prefetch
            onMouseEnter={prefetchSurveysWorkspace}
            onFocus={prefetchSurveysWorkspace}
          >
            问卷中心 <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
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
            type="button"
            className="ed-header-cta"
            data-testid="header-workspace-cta"
            aria-label={me.authenticated ? "进入我的工作台" : "登录并进入我的工作台"}
            onClick={() => {
              if (!me.authenticated) {
                navigate("login", "member");
                return;
              }
              navigate(me.mustChange ? "password" : me.profile ? "member" : "join");
            }}
          >
            我的工作台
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
      {me.authenticated && !me.mustChange && !me.report && ["mcm", "matching", "teams"].includes(view) && (
        <div className="ed-assessment-ribbon" role="region" aria-labelledby="assessment-required">
          <div className="ed-assessment-ribbon-inner">
            <div className="ed-assessment-ribbon-copy">
              <span id="assessment-required" className="ed-assessment-ribbon-tag">
                必做前置
              </span>
              <span className="ed-assessment-ribbon-sep" aria-hidden="true">/</span>
              <span className="ed-assessment-ribbon-text">
                {me.profile
                  ? "完成后即可参与竞赛组队、活动报名与项目登记"
                  : "先完善个人资料，即可完成测评并解锁组队与报名"}
              </span>
            </div>
            <button
              type="button"
              className="ed-assessment-ribbon-cta"
              disabled={busy}
              onClick={startQuiz}
            >
              <span>{me.profile ? "开始测评" : "完善资料"}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {view !== "home" && view !== "projects" && view !== "events" && view !== "recruitment" && view !== "mcm" && view !== "member" && view !== "matching" && view !== "admin" && view !== "join" && <div className="ic-view-bar" aria-label="当前位置"><button onClick={() => navigate("home")}>首页</button><span aria-hidden="true">/</span><strong>{({recruitment:"加入我们",projects:"项目探索",events:"活动与通知",teams:"组队",matching:"竞赛组队",activities:"活动报名",mcm:"美赛与组队",member:"我的工作台",admin:"管理工作台",join:"个人资料",login:"成员登录",password:"修改密码"} as Record<string,string>)[view] || "工作空间"}</strong><span>IOT CLUB / WORKSPACE</span></div>}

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
          portalActiveTarget={portalDive ? portalDive.launch.target : null}
          onStartPortalDive={startPortalDive}
          onOpenNotice={(n) => setNotice(n)}
          onOpenProject={(p) => setProject(p)}
          onSetFilter={(f) => setFilter(f)}
          onAskBot={(q) => {
            setBotPrompt(q);
            navigate("recruitment");
          }}
        />
      )}
      {portalDive && (
        <GlobeDivePortal
          launch={portalDive.launch}
          onSwapView={handlePortalSwapView}
          onComplete={handlePortalComplete}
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
        <EventsHub
          visibleNotices={visibleNotices}
          competitionNotices={competitionNotices}
          filteredEventNotices={filteredEventNotices}
          filter={filter}
          onFilterChange={setFilter}
          competitionCategory={competitionCategory}
          onCompetitionCategoryChange={setCompetitionCategory}
          eventSearch={eventSearch}
          onEventSearchChange={setEventSearch}
          authenticated={!!me.authenticated}
          admin={admin}
          joinedEventIds={me.events || []}
          eventLabel={eventLabel}
          onOpenNotice={(n) => setNotice(n)}
          onNavigate={navigate}
        />
      )}
      {view === "join" && !me.mustChange && (
        <section
          className={`ic-section ic-registration ic-join-enter${joinLeaving ? " is-leaving" : ""}`}
          data-testid="profile-editor-section"
        >
          <aside className="ic-registration-intro">
            {me.profile ? (
              <button
                type="button"
                className="ic-join-back-btn"
                disabled={joinLeaving}
                onClick={exitJoinToMember}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>返回我的工作台</span>
              </button>
            ) : (
              <span className="ic-kicker">MEMBER PROFILE</span>
            )}

            <h1>{me.profile ? "更新个人资料" : "完善成员资料"}</h1>
            <p className="ic-join-lead">
              {me.profile
                ? "修改后的资料会同步更新至你的成员档案与队友推荐信息。"
                : "填写基础信息与协作偏好，用于社团活动报名与竞赛互补组队。"}
            </p>

            {me.profile ? (
              <nav className="ic-join-anchors" aria-label="资料分区导航">
                {[
                  ["profile-basic", "01", "基本信息"],
                  ["profile-plan", "02", "投入计划与兴趣"],
                  ["profile-consent", "03", "授权与保存"],
                ].map(([targetId, num, title]) => (
                  <button
                    key={targetId}
                    type="button"
                    onClick={() =>
                      document
                        .getElementById(targetId)
                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                  >
                    <span>{num}</span>
                    <strong>{title}</strong>
                  </button>
                ))}
              </nav>
            ) : (
              <div className="ic-registration-steps">
                {[
                  ["01", "登记信息", "填写专业方向与常用协作时段。"],
                  ["02", "完成测评", "十道思维选择题，了解你的思考方式。"],
                  ["03", "互补组队", "双向确认意向后自动开放联系方式。"],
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
            )}

            <div className="ic-private-note ic-join-privacy">
              <div className="ic-join-privacy-head">
                <ShieldCheck size={17} aria-hidden="true" />
                <h3>信息可见范围</h3>
              </div>
              <dl className="ic-join-privacy-list">
                <div>
                  <dt>公开展示</dt>
                  <dd>昵称、专业年级、方向偏好与可用时间</dd>
                </div>
                <div>
                  <dt>互选后开放</dt>
                  <dd>微信号与邮箱，仅双方确认意向后可见</dd>
                </div>
                <div>
                  <dt>仅主办方可见</dt>
                  <dd>真实姓名与学号，不向其他成员公开</dd>
                </div>
              </dl>
            </div>

            {!me.authenticated &&
              (me.authMode === "password" ? (
                <button
                  type="button"
                  className="ic-button"
                  onClick={() => navigate("login")}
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
          </aside>

          <form
            className="ic-registration-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!me.authenticated) {
                setError("请先登录，以便安全保存和再次访问你的资料。");
                if (me.authMode === "password") navigate("login");
                return;
              }
              setBusy(true);
              setError("");
              try {
                await clubApi("profile", "PUT", profile);
                await refreshMe();
                notify("资料已保存");
                exitJoinToMember();
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="ic-form-heading" id="profile-basic">
              <h2>基本信息</h2>
              <span>标有 * 为必填</span>
            </div>
            <div className="ic-form-grid">
              {[
                ["nickname", "公开昵称", "例如：一个爱动手的人"],
                ["realName", "真实姓名", "仅主办方可见"],
                ["studentId", "学号", "仅主办方可见"],
                ["email", "邮箱", "请输入常用邮箱"],
                ["college", "学院", "所在学院"],
                ["major", "专业", "例如：物联网工程"],
              ].map(([k, l, ph]) => {
                const locked =
                  !!me.identity && ["realName", "studentId"].includes(k);
                return (
                  <label key={k} className="ic-join-field">
                    <span className="ic-field-label">
                      {l}
                      <em>*</em>
                      {locked && <small>已绑定</small>}
                    </span>
                    <input
                      required
                      maxLength={
                        k === "nickname" ? 24 : k === "email" ? 254 : 60
                      }
                      readOnly={locked}
                      type={k === "email" ? "email" : "text"}
                      value={(profile as any)[k] ?? ""}
                      placeholder={ph}
                      onChange={(e) =>
                        setProfile({ ...profile, [k]: e.target.value })
                      }
                    />
                  </label>
                );
              })}
            </div>
            <div className="ic-form-grid ic-form-grid-3">
              <label className="ic-join-field">
                <span className="ic-field-label">
                  微信号<em>*</em>
                </span>
                <input
                  required
                  maxLength={60}
                  type="text"
                  value={profile.wechat ?? ""}
                  placeholder="请输入微信号"
                  onChange={(e) =>
                    setProfile({ ...profile, wechat: e.target.value })
                  }
                />
              </label>
              <label className="ic-join-field">
                <span className="ic-field-label">
                  年级<em>*</em>
                </span>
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
              <label className="ic-join-field">
                <span className="ic-field-label">
                  校区<em>*</em>
                </span>
                <select
                  required
                  value={profile.campus ?? ""}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      campus: e.target.value as Profile["campus"],
                    })
                  }
                >
                  <option value="" disabled>
                    请选择校区
                  </option>
                  {campuses.map((campus) => (
                    <option key={campus}>{campus}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="ic-form-heading" id="profile-plan">
              <h2>投入计划与兴趣</h2>
              <span>用于推荐合拍队友</span>
            </div>
            <div className="ic-form-grid">
              <label className="ic-join-field">
                <span className="ic-field-label">每周可投入时间</span>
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
              <label className="ic-join-field">
                <span className="ic-field-label">参赛意愿</span>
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
            <label className="ic-join-field">
              <span className="ic-field-label">一句话介绍自己</span>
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

            <div className="ic-consents" id="profile-consent">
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
              <div className="ic-form-submit-actions">
                {me.profile && (
                  <button
                    type="button"
                    className="ic-button light"
                    disabled={busy || joinLeaving}
                    onClick={exitJoinToMember}
                  >
                    取消
                  </button>
                )}
                <button className="ic-button" disabled={busy || joinLeaving}>
                  {busy
                    ? "正在保存…"
                    : me.profile
                      ? "保存修改"
                      : "保存并进入成员工作台"}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </form>
        </section>
      )}
      {view === "member" && !me.mustChange && (
        <MemberWorkspace
          me={me}
          visibleNotices={visibleNotices}
          memberTab={memberTab}
          busy={busy}
          eventLabel={eventLabel}
          onTabChange={setMemberTab}
          onNavigate={navigate}
          onStartQuiz={startQuiz}
          onOpenNotice={(n) => setNotice(n)}
          onChooseTeammate={choose}
          onAcceptTeam={async () => {
            setBusy(true);
            try {
              await clubApi("team/confirm", "POST", { accept: true });
              await refreshMe();
              notify("已记录你的本人确认");
            } catch (e: any) {
              notify(e.message);
            } finally {
              setBusy(false);
            }
          }}
          onDeclineTeam={() =>
            setConfirm({
              title: "暂不加入这支队伍？",
              text: "当前建议队伍将解除，三位成员可重新匹配。",
              run: async () => {
                await clubApi("team/confirm", "POST", { accept: false });
                await refreshMe();
              },
            })
          }
        />
      )}
      {view === "matching" && !me.mustChange && (!me.authenticated || me.report) && (
        <CompetitionMatching
          authenticated={me.authenticated}
          onLogin={() => navigate("login")}
          onEditProfile={() => navigate("join")}
        />
      )}
      {view === "matching" && !me.mustChange && me.authenticated && !me.report && (
        <section className="ic-section" aria-label="完成测评后参加竞赛组队">
          <div className="ic-empty">
            <ClipboardList size={38} aria-hidden="true" />
            <h2>完成逻辑测评后开启竞赛组队</h2>
            <p>
              {me.profile
                ? "完成约 10 分钟的逻辑测评后，即可进入互补匹配池并查看候选队友与互选进度。"
                : "请先完善个人资料并完成逻辑测评，即可进入竞赛组队匹配池。"}
            </p>
            <button
              type="button"
              className="ic-button"
              disabled={busy}
              onClick={startQuiz}
            >
              {me.profile ? "开始逻辑测评" : "先完善个人资料"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}
      {view === "mcm" && <McmHub authenticated={!!(me.authenticated || admin)} onLogin={() => navigate("login")} onMatch={() => navigate("matching")} />}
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
              <Link
                className="ic-button"
                href="/surveys"
                prefetch
                onMouseEnter={prefetchSurveysWorkspace}
                onFocus={prefetchSurveysWorkspace}
              >
                前往管理员登录 <ArrowUpRight size={16} />
              </Link>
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
          <div className="ic-footer-brand-col">
            <a className="ic-brand" href="#home" onClick={(e) => { e.preventDefault(); navigate("home"); }}>
              <IotClubLogo variant="light" height={32} />
              <span className="ic-brand-sep" aria-hidden="true" />
              <span className="ic-brand-wordmark">物联网社</span>
            </a>
            <p className="ic-footer-tagline">连接想法，一起造出真实作品。</p>
            <p className="ic-footer-campus">西交利物浦大学太仓 · 物联网学院直属</p>
            <span className="ic-footer-caption">MAKE IT REAL, TOGETHER.</span>
          </div>
          <div className="ic-footer-col">
            <span>成员服务</span>
            <button onClick={() => navigate("member")}>我的工作台</button>
            <button onClick={() => navigate("matching")}>竞赛组队</button>
            <button onClick={() => navigate("activities")}>活动报名</button>
            <Link
              href="/surveys"
              prefetch
              className="ic-footer-ext-link"
              onMouseEnter={prefetchSurveysWorkspace}
              onFocus={prefetchSurveysWorkspace}
            >
              <span>问卷中心</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="ic-footer-col">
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
          </div>
        </div>
        <div className="ic-footer-bottom">
          <span>
            © {new Date().getFullYear()} IOT COMPETE CLUB · 西交利物浦大学太仓 ·
            物联网社
          </span>
          <span>
            从一个想法，到更多可能。
            <ArrowUpRight size={13} aria-hidden="true" />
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
        <AssessmentQuizModal
          questions={quiz.questions}
          question={question}
          step={step}
          answers={answers}
          busy={busy}
          error={error}
          visibilityNotice={visibility.notice}
          categoryNames={assessmentCategoryNames}
          getImageSrc={assessmentImage}
          onSelectStep={setStep}
          onSelectAnswer={(questionId, optionIndex) =>
            setAnswers({ ...answers, [questionId]: optionIndex })
          }
          onPrev={() => setStep(step - 1)}
          onNext={() => setStep(step + 1)}
          onClose={() => setQuiz(null)}
          onSubmit={async () => {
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
        />
      )}
      {notice && (() => {
        const sections = parseNoticeSections(notice.content);
        const diff = notice.kind === "competition" ? parseDifficultyLevel(competitionInfo(notice)?.difficulty) : null;
        return (
          <div className="ic-overlay" onClick={() => setNotice(null)}>
            <div className="ic-modal ic-notice-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              <div className="ic-modal-head">
                <div className="ed-modal-kicker-row">
                  <span className="ed-modal-kind">{eventLabel(notice)}</span>
                  {notice.kind === "competition" && (
                    <>
                      <span className="ed-ev-sep" aria-hidden="true">/</span>
                      <CompetitionTags notice={notice} />
                    </>
                  )}
                  {diff && (
                    <>
                      <span className="ed-ev-sep" aria-hidden="true">/</span>
                      <span>难度参考 {diff.label}</span>
                    </>
                  )}
                </div>
                <button onClick={() => setNotice(null)} aria-label="关闭通知">
                  <X size={21} />
                </button>
              </div>
              <h2>{notice.title}</h2>
              <div className="ed-modal-meta-strip">
                <span className="ed-modal-meta-item">
                  <CalendarDays size={14} aria-hidden="true" />
                  <span>
                    {notice.kind === "competition"
                      ? competitionDateLabel(notice)
                      : notice.event_at
                        ? new Date(notice.event_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })
                        : notice.created_at
                          ? new Date(notice.created_at).toLocaleDateString("zh-CN")
                          : "时间待通知"}
                  </span>
                </span>
                {notice.location && notice.kind !== "competition" && (
                  <span className="ed-modal-meta-item">
                    <MapPin size={14} aria-hidden="true" />
                    <span>{notice.location}</span>
                  </span>
                )}
              </div>
              <div className="ed-modal-sections">
                {sections.map((section, idx) => (
                  <div className="ed-modal-section" key={idx}>
                    {section.heading && <h3>{section.heading}</h3>}
                    <div className="ed-modal-section-body">
                      {section.body.split(/(https?:\/\/[^\s]+)/g).map((part: string, i: number) =>
                        /^https?:\/\//.test(part) ? (
                          <a key={i} href={part} target="_blank" rel="noopener noreferrer">
                            {part}
                          </a>
                        ) : (
                          part
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {notice.photo && (
                <img
                  src={notice.photo}
                  alt={notice.title + "现场照片"}
                  referrerPolicy="no-referrer"
                  style={{ width: "100%", maxHeight: "24rem", objectFit: "contain", borderRadius: "6px", marginBottom: "18px" }}
                />
              )}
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
        );
      })()}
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
