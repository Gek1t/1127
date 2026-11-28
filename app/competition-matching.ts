import { dimensionNames, rankCandidates, type Dimension } from "./club-domain";
import {
  type IncomingSelectionRecord,
  type SelectionRecord,
  shouldRevealSelectionContact,
  sortSelectionRecords,
} from "../lib/competition-matching";

type MatchingMember = {
  id: string; size: number; profile: string; report: string; status: string; chosen?: number; mutual?: number;
};

function extractDirections(reportJson: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(reportJson || "null") as {
      directions?: Array<{ name?: string; dimension?: Dimension }>;
    } | null;
    if (!Array.isArray(parsed?.directions)) return [];
    return parsed.directions
      .map((d) => d?.name || (d?.dimension ? dimensionNames[d.dimension] : ""))
      .filter((label): label is string => Boolean(label));
  } catch {
    return [];
  }
}

export function rankCompetitionCandidates(member: MatchingMember, pool: MatchingMember[]) {
  const eligible = pool.filter(candidate => candidate.id !== member.id && candidate.size + member.size <= 3);
  const details = new Map(eligible.map(candidate => [candidate.id, candidate]));
  // Competition registration is the opt-in for this pool.
  return rankCandidates(member, eligible, [], 12, false).map(card => {
    const candidate = details.get(card.id)!;
    const profile = JSON.parse(candidate.profile);
    return {
      id: card.id, nickname: card.nickname, major: card.major, size: candidate.size,
      campus: profile.campus ?? null, roles: card.roles, directions: card.directions,
      reasons: card.reasons, chosen: candidate.chosen ?? 0,
      selectedMe: candidate.mutual ?? 0,
    };
  });
}

export async function competitionMatching(
  db: D1Database,
  memberId: string,
  competitionId: string,
  method: string,
  body: () => Promise<any>,
) {
  const builtIn = { id: "mcm", title: "美赛组队" };
  const catalog = await db.prepare(
    "SELECT id,title FROM club_notices WHERE kind='competition' AND status='published' ORDER BY created_at DESC",
  ).all<{ id: string; title: string }>();
  if (!competitionId && method === "GET") return [builtIn, ...catalog.results];
  if (competitionId !== builtIn.id && !catalog.results.some(item => item.id === competitionId))
    throw Error("该比赛暂未开放组队");

  const { completed = 0 } = await db.prepare(
    "SELECT COUNT(*) AS completed FROM club_members WHERE status='active' AND report IS NOT NULL",
  ).first<{ completed: number }>() ?? {};
  const available = `
    SELECT e.member_id AS id,e.current_size AS size,json_extract(m.profile,'$.nickname') AS nickname
    FROM club_competition_entries e JOIN club_members m ON m.id=e.member_id
    WHERE e.competition_id=? AND e.current_size IN (1,2) AND m.status='active' AND m.report IS NOT NULL
      AND NOT EXISTS(SELECT 1 FROM club_competition_rosters r WHERE r.competition_id=e.competition_id AND r.member_id=e.member_id)
  `;
  const readEntry = () => db.prepare(`
    SELECT e.team_size AS size,e.current_size AS currentSize,r.team_id AS teamId,r.confirmed,t.name
    FROM club_competition_entries e LEFT JOIN club_competition_rosters r
      ON r.competition_id=e.competition_id AND r.member_id=e.member_id
    LEFT JOIN club_competition_teams t ON t.id=r.team_id
    WHERE e.competition_id=? AND e.member_id=?
  `).bind(competitionId, memberId).first<{
    size: number; currentSize: number | null; teamId: string | null; confirmed: number | null; name: string | null;
  }>();
  if (method === "POST") {
    const input = await body();
    if (input.action === "join" || input.action === "create") {
      const size = input.size;
      const name = typeof input.name === "string" ? input.name.trim() : "";
      if (input.action === "create" ? size !== 3 || !name || name.length > 50 : size !== 1 && size !== 2)
        throw Error("请选择现有队伍人数，满三人时填写队伍名称（最多 50 字）");
      const existing = await readEntry();
      if (existing?.teamId && !(input.action === "create" && existing.currentSize === 3 && existing.name === name))
        throw Error("该比赛已有队伍");
      const joinedAt = new Date().toISOString();
      const id = crypto.randomUUID();
      const save = db.prepare(`
        INSERT INTO club_competition_entries(competition_id,member_id,team_size,current_size,joined_at)
        VALUES (?,?,3,?,?)
        ON CONFLICT(competition_id,member_id) DO UPDATE SET
          current_size=excluded.current_size,team_size=3,joined_at=excluded.joined_at
        WHERE current_size IS NOT excluded.current_size AND NOT EXISTS (
          SELECT 1 FROM club_competition_rosters WHERE competition_id=? AND member_id=?
        )
      `).bind(competitionId, memberId, size, joinedAt, competitionId, memberId);
      await db.batch([
        db.prepare(`
          DELETE FROM club_competition_choices WHERE competition_id=? AND (source=? OR target=?)
          AND EXISTS(SELECT 1 FROM club_competition_entries WHERE competition_id=? AND member_id=? AND current_size IS NOT ?)
          AND NOT EXISTS(SELECT 1 FROM club_competition_rosters WHERE competition_id=? AND member_id=?)
        `).bind(competitionId, memberId, memberId, competitionId, memberId, size, competitionId, memberId),
        save,
        ...(input.action === "create" ? [
          db.prepare(`
            INSERT INTO club_competition_teams(id,competition_id,team_size,created_at,name)
            SELECT ?,?,3,?,? WHERE NOT EXISTS(
              SELECT 1 FROM club_competition_rosters WHERE competition_id=? AND member_id=?
            )
          `).bind(id, competitionId, joinedAt, name, competitionId, memberId),
          db.prepare(`
            INSERT INTO club_competition_rosters(competition_id,member_id,team_id,confirmed)
            SELECT ?,?,?,1 WHERE EXISTS(SELECT 1 FROM club_competition_teams WHERE id=?)
          `).bind(competitionId, memberId, id, id),
        ] : []),
      ]);
    } else if (input.action === "choose") {
      if (completed < 10) throw Error("完成逻辑测评的人数尚未达到 10 人");
      if (typeof input.target !== "string" || input.target === memberId) throw Error("请选择有效的候选成员");
      const id = crypto.randomUUID();
      const team = `
        WITH pool AS (${available}), pairs AS (
          SELECT c.source,c.target FROM club_competition_choices c
          JOIN club_competition_choices b ON b.competition_id=c.competition_id AND b.source=c.target AND b.target=c.source
          WHERE c.competition_id=?
        ), options AS (
          SELECT me.id AS first,other.id AS second,NULL AS third
          FROM pool me JOIN pairs p ON p.source=me.id JOIN pool other ON other.id=p.target
          WHERE me.id=? AND me.size+other.size=3
          UNION ALL
          SELECT me.id,other.id,third.id
          FROM pool me JOIN pairs p ON p.source=me.id JOIN pool other ON other.id=p.target
          JOIN pairs q ON q.source=me.id JOIN pool third ON third.id=q.target
          JOIN pairs z ON z.source=other.id AND z.target=third.id
          WHERE me.id=? AND me.size=1 AND other.size=1 AND third.size=1 AND other.id<third.id
        )
        SELECT * FROM options ORDER BY third IS NOT NULL,second,third LIMIT 1
      `;
      await db.batch([
        db.prepare(`
          INSERT OR IGNORE INTO club_competition_choices(competition_id,source,target)
          WITH pool AS (${available})
          SELECT ?,a.id,b.id FROM pool a JOIN pool b ON a.id<>b.id
          WHERE a.id=? AND b.id=? AND a.size+b.size<=3
        `).bind(competitionId, competitionId, memberId, input.target),
        db.prepare(`
          INSERT INTO club_competition_teams(id,competition_id,team_size,created_at)
          SELECT ?,?,3,? FROM (${team})
        `).bind(id, competitionId, new Date().toISOString(), competitionId, competitionId, memberId, memberId),
        db.prepare(`
          INSERT INTO club_competition_rosters(competition_id,member_id,team_id,confirmed)
          WITH chosen AS (${team})
          SELECT ?,members.value,?,(chosen.third IS NOT NULL) FROM chosen,json_each(json_array(first,second,third)) members
          WHERE members.value IS NOT NULL AND EXISTS(SELECT 1 FROM club_competition_teams WHERE id=?)
        `).bind(competitionId, competitionId, memberId, memberId, competitionId, id, id),
      ]);
    } else if (input.action === "unchoose") {
      if (typeof input.target !== "string" || input.target === memberId) throw Error("请选择有效的成员");
      await db.prepare(`
        DELETE FROM club_competition_choices
        WHERE competition_id=? AND source=? AND target=?
          AND NOT EXISTS(SELECT 1 FROM club_competition_rosters WHERE competition_id=? AND member_id=?)
      `).bind(competitionId, memberId, input.target, competitionId, memberId).run();
    } else if (input.action === "confirm") {
      if (typeof input.teamId !== "string") throw Error("请刷新后确认队伍");
      await db.prepare(
        "UPDATE club_competition_rosters SET confirmed=1 WHERE competition_id=? AND member_id=? AND team_id=?",
      ).bind(competitionId, memberId, input.teamId).run();
    } else if (input.action === "cancel" && competitionId === "mcm") {
      const teamId = typeof input.teamId === "string" ? input.teamId : "";
      const current = await readEntry();
      if (current && (current.teamId ?? "") !== teamId) throw Error("报名状态已更新，请刷新后再取消");
      const ownedTeam = "SELECT team_id FROM club_competition_rosters WHERE competition_id=? AND member_id=? AND team_id=?";
      const [,, removed] = await db.batch([
        db.prepare(`
          DELETE FROM club_competition_choices WHERE competition_id=? AND (
            source IN (SELECT member_id FROM club_competition_rosters WHERE team_id IN (${ownedTeam})) OR
            target IN (SELECT member_id FROM club_competition_rosters WHERE team_id IN (${ownedTeam}))
          )
        `).bind(competitionId, competitionId, memberId, teamId, competitionId, memberId, teamId),
        db.prepare(`
          DELETE FROM club_competition_teams WHERE competition_id=? AND id IN (${ownedTeam})
        `).bind(competitionId, competitionId, memberId, teamId),
        db.prepare(`
          DELETE FROM club_competition_entries WHERE competition_id=? AND member_id=?
          AND NOT EXISTS(SELECT 1 FROM club_competition_rosters WHERE competition_id=? AND member_id=?)
        `).bind(competitionId, memberId, competitionId, memberId),
      ]);
      if (current && !removed.meta.changes) throw Error("报名状态已更新，请刷新后再取消");
    } else if (input.action === "leave") {
      const teamId = typeof input.teamId === "string" ? input.teamId : "";
      await db.batch([
        db.prepare(`
          DELETE FROM club_competition_teams WHERE competition_id=? AND id=?
            AND EXISTS(SELECT 1 FROM club_competition_rosters WHERE team_id=? AND member_id=?)
            AND EXISTS(SELECT 1 FROM club_competition_rosters WHERE team_id=? AND confirmed=0)
        `).bind(competitionId, teamId, teamId, memberId, teamId),
        db.prepare(`
          DELETE FROM club_competition_entries WHERE competition_id=? AND member_id=?
            AND NOT EXISTS(SELECT 1 FROM club_competition_rosters WHERE competition_id=? AND member_id=?)
        `).bind(competitionId, memberId, competitionId, memberId),
      ]);
    } else {
      throw Error("无效的组队操作");
    }
  }

  const entry = await readEntry();
  const roster = entry?.teamId ? await db.prepare(`
    WITH team_roster AS (
      SELECT r.member_id,r.confirmed,m.profile,m.status,a.username
      FROM club_competition_rosters r
      LEFT JOIN club_members m ON m.id=r.member_id
      LEFT JOIN club_accounts a ON a.id=r.member_id
      WHERE r.competition_id=? AND r.team_id=?
    ), visible_roster AS (
      SELECT teammate.*,teammate.member_id=viewer.member_id AS isSelf,
        teammate.member_id<>viewer.member_id AND teammate.status='active' AND viewer.status='active'
          AND json_extract(teammate.profile,'$.contactConsent')=1
          AND json_extract(viewer.profile,'$.contactConsent')=1
          AND NOT EXISTS (SELECT 1 FROM team_roster WHERE confirmed=0) AS shareContact
      FROM team_roster teammate JOIN team_roster viewer ON viewer.member_id=?
    )
    SELECT COALESCE(NULLIF(json_extract(profile,'$.nickname'),''),username,'成员') AS nickname,
      confirmed,isSelf,
      CASE WHEN shareContact THEN NULLIF(json_extract(profile,'$.wechat'),'') END AS wechat,
      CASE WHEN shareContact THEN NULLIF(json_extract(profile,'$.email'),'') END AS email
    FROM visible_roster ORDER BY member_id
  `).bind(competitionId, entry.teamId, memberId).all<{
    nickname: string; confirmed: number; isSelf: number; wechat: string | null; email: string | null;
  }>() : null;
  let candidates: ReturnType<typeof rankCompetitionCandidates> = [];
  let mutualMatches: { id: string; nickname: string }[] = [];
  let selections: SelectionRecord[] = [];
  let incomingSelections: IncomingSelectionRecord[] = [];
  let potentialTeammates: { id: string; nickname: string; chosen: number }[] = [];
  if (completed >= 10 && entry?.currentSize && entry.currentSize < 3 && !entry.teamId) {
    const { results } = await db.prepare(`
      WITH pool AS (${available})
      SELECT p.id,p.size,p.nickname,m.profile,m.report,m.status,
        EXISTS(SELECT 1 FROM club_competition_choices c
          WHERE c.competition_id=? AND c.source=? AND c.target=p.id) AS chosen,
        EXISTS(SELECT 1 FROM club_competition_choices c
          WHERE c.competition_id=? AND c.source=p.id AND c.target=?) AS mutual
      FROM pool p JOIN club_members m ON m.id=p.id
      WHERE p.id=? OR p.size+?<=3
      ORDER BY p.id
    `).bind(competitionId, competitionId, memberId, competitionId, memberId, memberId, entry.currentSize)
      .all<MatchingMember & { nickname: string | null }>();
    const member = results.find(candidate => candidate.id === memberId);
    if (member) {
      const viewerProfile = JSON.parse(member.profile);
      candidates = rankCompetitionCandidates(member, results);
      mutualMatches = results
        .filter(candidate => candidate.id !== memberId && candidate.chosen && candidate.mutual)
        .map(({ id, nickname }) => ({ id, nickname: nickname || "成员" }));

      selections = sortSelectionRecords(
        results
          .filter(candidate => candidate.id !== memberId && Boolean(candidate.chosen))
          .map(candidate => {
            const peerProfile = JSON.parse(candidate.profile);
            const isMutual = Boolean(candidate.mutual);
            const contactShared = shouldRevealSelectionContact({
              mutual: isMutual,
              viewerConsent: Boolean(viewerProfile.contactConsent),
              peerConsent: Boolean(peerProfile.contactConsent),
              viewerActive: member.status === "active",
              peerActive: candidate.status === "active",
            });
            return {
              id: candidate.id,
              nickname: candidate.nickname || peerProfile.nickname || "成员",
              size: candidate.size,
              campus: peerProfile.campus ?? null,
              major: peerProfile.major ?? null,
              roles: Array.isArray(peerProfile.roles) ? peerProfile.roles : [],
              directions: extractDirections(candidate.report),
              theySelectedMe: isMutual,
              status: isMutual ? "mutual" : "waiting",
              wechat: contactShared && peerProfile.wechat ? String(peerProfile.wechat) : null,
              email: contactShared && peerProfile.email ? String(peerProfile.email) : null,
              contactShared,
            };
          }),
      );

      incomingSelections = results
        .filter(candidate => candidate.id !== memberId && !candidate.chosen && Boolean(candidate.mutual))
        .map(candidate => {
          const peerProfile = JSON.parse(candidate.profile);
          return {
            id: candidate.id,
            nickname: candidate.nickname || peerProfile.nickname || "成员",
            size: candidate.size,
            campus: peerProfile.campus ?? null,
            major: peerProfile.major ?? null,
            roles: Array.isArray(peerProfile.roles) ? peerProfile.roles : [],
            directions: extractDirections(candidate.report),
          };
        });

      if (member.size === 1) {
        const { results: teammates } = await db.prepare(`
          WITH pool AS (${available}), pairs AS (
            SELECT c.source,c.target FROM club_competition_choices c
            JOIN club_competition_choices b
              ON b.competition_id=c.competition_id AND b.source=c.target AND b.target=c.source
            WHERE c.competition_id=?
          )
          SELECT DISTINCT peer.id,COALESCE(peer.nickname,'成员') AS nickname,
            EXISTS(SELECT 1 FROM club_competition_choices c
              WHERE c.competition_id=? AND c.source=? AND c.target=peer.id) AS chosen
          FROM pairs mine JOIN pool shared ON shared.id=mine.target AND shared.size=1
          JOIN pairs theirs ON theirs.target=shared.id
          JOIN pool peer ON peer.id=theirs.source AND peer.size=1
          WHERE mine.source=? AND peer.id<>mine.source
            AND NOT EXISTS(SELECT 1 FROM pairs direct WHERE direct.source=mine.source AND direct.target=peer.id)
          ORDER BY nickname,peer.id
        `).bind(competitionId, competitionId, competitionId, memberId, memberId)
          .all<(typeof potentialTeammates)[number]>();
        potentialTeammates = teammates;
      }
    }
  }
  return {
    entry,
    roster: roster?.results ?? [],
    candidates,
    mutualMatches,
    selections,
    incomingSelections,
    potentialTeammates,
    completed,
  };
}

