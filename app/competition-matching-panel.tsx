"use client";

import { useEffect, useState } from "react";
import { clubApi } from "./club-admin";

type Competition = { id: string; title: string };
type MatchState = {
  entry: { size: number; currentSize: number | null; name: string | null; teamId: string | null; confirmed: number | null } | null;
  roster: { nickname: string; confirmed: number; isSelf: number; wechat: string | null; email: string | null }[];
  candidates: { id: string; nickname: string; size: number; chosen: number; campus: string | null; major: string | null; roles: string[]; directions: string[] }[];
  mutualMatches?: { id: string; nickname: string }[];
  potentialTeammates?: { id: string; nickname: string; chosen: number }[];
  completed: number;
};

export default function CompetitionMatching({
  authenticated,
  onLogin,
  onEditProfile,
  preferredCompetition,
}: {
  preferredCompetition?: string;
  authenticated: boolean;
  onLogin: () => void;
  onEditProfile: () => void;
}) {
  const [catalog, setCatalog] = useState<Competition[]>([]);
  const [competition, setCompetition] = useState("");
  const [size, setSize] = useState(1);
  const [name, setName] = useState("");
  const [state, setState] = useState<MatchState | null>(null);
  const [candidateGroup, setCandidateGroup] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = competition ? "competition-matching/" + encodeURIComponent(competition) : "";

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    clubApi("competition-matching").then((items: Competition[]) => {
      if (active) {
        setCatalog(items);
        if (preferredCompetition === "mcm") {
          const mcm = items.find(item => /美赛|MCM|ICM/i.test(item.title));
          if (mcm) setCompetition(mcm.id);
        }
      }
    }).catch((error: Error) => {
      if (active) setError(error.message);
    });
    return () => { active = false; };
  }, [authenticated, preferredCompetition]);

  useEffect(() => {
    if (!authenticated || !path) return;
    let active = true;
    setBusy(true);
    clubApi(path).then((data: MatchState) => {
      if (!active) return;
      setState(data);
      if (data.entry?.currentSize) setSize(data.entry.currentSize);
    }).catch((error: Error) => {
      if (active) setError(error.message);
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [authenticated, path]);

  async function update(action: "join" | "create" | "choose" | "confirm" | "leave" | "cancel" | "refresh", target?: string) {
    setBusy(true);
    setError("");
    try {
      const refreshingCandidates = action === "join" && state?.entry?.currentSize === size;
      const next: MatchState = await (action === "refresh" || refreshingCandidates
        ? clubApi(path)
        : clubApi(path, "POST", { action, size, name, target, teamId: state?.entry?.teamId }));
      setState(next);
      if (action === "join") {
        const groups = Math.max(1, Math.ceil(next.candidates.length / 2));
        setCandidateGroup(refreshingCandidates ? (visibleGroup + 1) % groups : 0);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "暂时无法完成操作");
    } finally {
      setBusy(false);
    }
  }

  const candidates = state?.candidates ?? [];
  const groupCount = Math.ceil(candidates.length / 2);
  const visibleGroup = Math.min(candidateGroup, Math.max(0, groupCount - 1));
  const visibleCandidates = candidates.slice(visibleGroup * 2, visibleGroup * 2 + 2);
  const entry = state?.entry;
  const roster = state?.roster ?? [];
  const mutualMatches = state?.mutualMatches ?? [];
  const mutualIds = new Set(mutualMatches.map(match => match.id));
  const cancelRegistration = () => {
    const message = entry?.teamId
      ? "取消报名会解除本站的美赛队伍登记。通过互选组队的其他成员将回到匹配池。确定取消吗？"
      : "确定取消美赛报名？你的互选记录将清除，之后可以重新报名。";
    if (window.confirm(message)) void update("cancel");
  };
  const complete = !!entry && roster.length > 0 && roster.every(member => member.confirmed);


  return (
    <section className="ic-section">
      <div className="ic-section-title">
        <div>
          <h1>{catalog.find(item => item.id === competition)?.title ?? "竞赛组队"}</h1>
          <p>选择队伍现有人数。未组队或已有两人可参与互选，已有三人可直接登记队名。</p>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {!authenticated ? (
        <button className="ic-button" onClick={onLogin}>登录后参加组队</button>
      ) : !competition ? (
        <div className="ic-notice-list">
          {catalog.map(item => (
            <button key={item.id} className="ic-event-card" onClick={() => {
              setError("");
              setCompetition(item.id);
            }}>
              <h2>{item.title}</h2>
              <p>进入组队</p>
            </button>
          ))}
        </div>
      ) : (
        <>
          <button className="ic-button light" disabled={busy} onClick={() => {
            setCompetition("");
            setState(null);
            setCandidateGroup(0);
            setSize(1);
            setName("");
            setError("");
          }}>返回比赛列表</button>
          <div className="ic-empty" aria-busy={busy}>
            {entry?.teamId ? (
              <>
                <h2>{complete ? "组队成功" : "已匹配队友，等待确认"}</h2>
                {entry.name && <p>{entry.name}</p>}
                <p>本站已登记 {roster.length} 个成员账号 · 队伍人数 {entry.size} 人</p>
                {roster.length < entry.size && <p>报名时填报的线下队友人数计入队伍人数。下方名单仅显示已关联到本站队伍的账号。</p>}
                <ul>{roster.map((member, index) => (
                  <li key={index}>{member.nickname}{member.isSelf ? "（你）" : ""} · {member.confirmed ? "已确认" : "待确认"}</li>
                ))}</ul>
                {complete && (
                  <section aria-label="联系队友">
                    <h3>联系队友</h3>
                    {roster.filter(member => !member.isSelf).map((member, index) => (
                      <div key={index} className="ic-summary-row">
                        <strong>{member.nickname}</strong>
                        <div>
                          {member.wechat && <p>微信号：<strong>{member.wechat}</strong></p>}
                          {member.email && <a href={`mailto:${encodeURIComponent(member.email).replace(/%40/g, "@")}`}>{member.email}</a>}
                          {!member.wechat && !member.email && <p>双方同意交换并填写联系方式后可查看。</p>}
                        </div>
                      </div>
                    ))}
                    {roster.every(member => member.isSelf) && <p>目前只有你的账号登记在本站队伍中。</p>}
                    <button type="button" className="ic-button light" onClick={onEditProfile}>管理我的联系方式与授权</button>
                  </section>
                )}
                {!complete && (
                  <>
                    <button className="ic-button" disabled={busy || !!entry.confirmed} onClick={() => update("confirm")}>
                      {entry.confirmed ? "已确认" : "确认组队"}
                    </button>
                    {competition !== "mcm" && <button className="ic-button light" disabled={busy} onClick={() => update("leave")}>退出匹配</button>}
                  </>
                )}
                <button className="ic-button light" disabled={busy} onClick={async () => {
                  setBusy(true);
                  setError("");
                  try { setState(await clubApi(path)); }
                  catch (error) { setError(error instanceof Error ? error.message : "暂时无法刷新"); }
                  finally { setBusy(false); }
                }}>刷新队伍</button>
              </>
            ) : (
              <>
                {mutualMatches.length > 0 && (
                  <section aria-label="已互选">
                    <h3>已与 {mutualMatches.length} 人互选</h3>
                    <ul>{mutualMatches.map(match => <li key={match.id}>{match.nickname}</li>)}</ul>
                    <p>三名单人参赛者两两互选后，系统会自动组队。</p>
                  </section>
                )}
                <h2>队伍现有人数</h2>
                <label>包含你本人
                  <select value={size} disabled={busy} onChange={event => setSize(Number(event.target.value))}>
                    <option value={1}>未组队</option>
                    <option value={2}>2 人</option>
                    <option value={3}>3 人</option>
                  </select>
                </label>
                {size === 3 ? (
                  <>
                    <label>队伍名称 <input value={name} maxLength={50} onChange={event => setName(event.target.value)} /></label>
                    <button className="ic-button" disabled={busy || !state || !name.trim()} onClick={() => update("create")}>创建队伍</button>
                  </>
                ) : (
                  <>
                    <button className="ic-button" disabled={busy || !state} onClick={() => update("join")}>
                      {entry?.currentSize === size ? "刷新候选" : "进入匹配"}
                    </button>
                    {state && state.completed < 10 && <p>已有 {state.completed}/10 人完成逻辑测评，满 10 人开放互选。</p>}
                    {entry?.currentSize === size && state && state.completed >= 10 && (
                      <>
                        {!!state.potentialTeammates?.length && (
                          <section aria-label="可一起组队">
                            <h3>可一起组队</h3>
                            <p>你和以下成员已各自与同一人互选。你们也互选后，系统会自动组成三人队。</p>
                            {state.potentialTeammates.map(teammate => (
                              <div className="ic-summary-row" key={teammate.id}>
                                <strong>{teammate.nickname}</strong>
                                <button className="ic-button light" disabled={busy || !!teammate.chosen} onClick={() => update("choose", teammate.id)}>
                                  {teammate.chosen ? "已选择，等对方选择" : "选择"}
                                </button>
                              </div>
                            ))}
                          </section>
                        )}
                        {state.candidates.length === 0 && <p>暂无符合条件的候选成员。</p>}
                        {groupCount > 1 && <p>第 {visibleGroup + 1} / {groupCount} 组</p>}
                        <div className="ic-notice-list">
                          {visibleCandidates.map(candidate => (
                            <article className="ic-event-card" key={candidate.id}>
                              <h3>{candidate.nickname}</h3>
                              <p>{candidate.size === 1 ? "未组队" : "已有 2 人"} · {candidate.campus || "校区未填写"}{candidate.major ? " · " + candidate.major : ""}</p>
                              <p>测评优势方向：{candidate.directions.join("、") || "暂无明确方向"}</p>
                              <p>偏好分工：{candidate.roles.join("、") || "未填写"}</p>
                              <button className="ic-button light" disabled={busy || !!candidate.chosen} onClick={() => update("choose", candidate.id)}>
                                {mutualIds.has(candidate.id) ? "已互选" : candidate.chosen ? "已选择" : "选择"}
                              </button>
                            </article>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}
                {entry && competition !== "mcm" && <button className="ic-button light" disabled={busy} onClick={() => update("leave")}>退出匹配</button>}
              </>
            )}
            {entry && competition === "mcm" && (
              <button className="ic-button light" disabled={busy} onClick={cancelRegistration}>取消美赛报名</button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
