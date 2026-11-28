import { ensureDeveloperAccount } from "./seed-developer-account";
import { ensureMatchingDemoPool } from "./seed-matching-pool";

export interface SchemaDatabase {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(): Promise<T | null> | T | null;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }> | { results: T[] };
      run(): Promise<unknown> | unknown;
    };
    first<T = Record<string, unknown>>(): Promise<T | null> | T | null;
    all<T = Record<string, unknown>>(): Promise<{ results: T[] }> | { results: T[] };
    run(): Promise<unknown> | unknown;
  };
}

const CREATE_TABLE_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS attempts (
    key TEXT PRIMARY KEY NOT NULL,
    count INTEGER NOT NULL,
    reset INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY NOT NULL,
    expires INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS surveys (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    status TEXT NOT NULL,
    questions TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    version INTEGER DEFAULT 1 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY NOT NULL,
    survey_id TEXT NOT NULL,
    visitor TEXT NOT NULL,
    answers TEXT NOT NULL,
    created_at TEXT NOT NULL,
    member_id TEXT,
    FOREIGN KEY (survey_id) REFERENCES surveys(id) ON UPDATE no action ON DELETE cascade
  )`,
  `CREATE TABLE IF NOT EXISTS club_attendance (
    id TEXT PRIMARY KEY NOT NULL,
    notice_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_audit (
    id TEXT PRIMARY KEY NOT NULL,
    action TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_choices (
    id TEXT PRIMARY KEY NOT NULL,
    source TEXT NOT NULL,
    target TEXT NOT NULL,
    choice TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_members (
    id TEXT PRIMARY KEY NOT NULL,
    profile TEXT NOT NULL,
    report TEXT,
    assessment_id TEXT,
    team_id TEXT,
    status TEXT DEFAULT 'active' NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_notices (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    kind TEXT NOT NULL,
    event_at TEXT,
    location TEXT,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    photo TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS club_questions (
    id TEXT PRIMARY KEY NOT NULL,
    dimension TEXT NOT NULL,
    content TEXT NOT NULL,
    enabled INTEGER DEFAULT 1 NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_teams (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    members TEXT NOT NULL,
    confirmations TEXT NOT NULL,
    status TEXT NOT NULL,
    note TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_roster (
    member_id TEXT PRIMARY KEY NOT NULL,
    team_id TEXT NOT NULL,
    FOREIGN KEY (team_id) REFERENCES club_teams(id) ON UPDATE no action ON DELETE cascade
  )`,
  `CREATE TABLE IF NOT EXISTS club_runs (
    id TEXT PRIMARY KEY NOT NULL,
    member_id TEXT NOT NULL,
    snapshot TEXT NOT NULL,
    answers TEXT,
    analysis TEXT,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    status TEXT DEFAULT 'active' NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_visibility (
    run_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    duration_ms INTEGER,
    PRIMARY KEY(run_id, event_id),
    FOREIGN KEY (run_id) REFERENCES club_runs(id) ON UPDATE no action ON DELETE cascade
  )`,
  `CREATE TABLE IF NOT EXISTS club_accounts (
    id TEXT PRIMARY KEY NOT NULL,
    username TEXT NOT NULL,
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    real_name TEXT,
    student_id TEXT,
    must_change INTEGER DEFAULT 0 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_sessions (
    token TEXT PRIMARY KEY NOT NULL,
    account_id TEXT NOT NULL,
    expires INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_recoveries (
    account_id TEXT PRIMARY KEY NOT NULL,
    requested_at TEXT NOT NULL,
    resolved_at TEXT,
    FOREIGN KEY (account_id) REFERENCES club_accounts(id) ON UPDATE no action ON DELETE no action
  )`,
  `CREATE TABLE IF NOT EXISTS club_content_editors (
    account_id TEXT PRIMARY KEY NOT NULL REFERENCES club_accounts(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS club_admins (
    account_id TEXT PRIMARY KEY NOT NULL REFERENCES club_accounts(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_mcm_enrollment (
    member_id TEXT PRIMARY KEY NOT NULL REFERENCES club_members(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS club_candidate_slots (
    member_id TEXT NOT NULL REFERENCES club_members(id) ON DELETE CASCADE,
    candidate_id TEXT NOT NULL,
    slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 4),
    PRIMARY KEY(member_id, slot),
    UNIQUE(member_id, candidate_id)
  )`,
  `CREATE TABLE IF NOT EXISTS club_projects (
    id TEXT PRIMARY KEY NOT NULL,
    member_id TEXT NOT NULL REFERENCES club_members(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL,
    track TEXT NOT NULL DEFAULT 'autonomous',
    stage TEXT NOT NULL DEFAULT 'recruiting',
    looking_for TEXT NOT NULL DEFAULT '[]',
    tech_stack TEXT NOT NULL DEFAULT '',
    is_public INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS club_competition_entries (
    competition_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    team_size INTEGER NOT NULL CHECK(team_size BETWEEN 2 AND 5),
    joined_at TEXT NOT NULL,
    current_size INTEGER CHECK(current_size BETWEEN 1 AND 3),
    PRIMARY KEY (competition_id, member_id)
  )`,
  `CREATE TABLE IF NOT EXISTS club_competition_teams (
    id TEXT PRIMARY KEY,
    competition_id TEXT NOT NULL,
    team_size INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    name TEXT,
    UNIQUE (competition_id, id)
  )`,
  `CREATE TABLE IF NOT EXISTS club_competition_rosters (
    competition_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    team_id TEXT NOT NULL,
    confirmed INTEGER NOT NULL DEFAULT 0 CHECK(confirmed IN (0,1)),
    PRIMARY KEY (competition_id, member_id),
    FOREIGN KEY (competition_id, member_id) REFERENCES club_competition_entries(competition_id, member_id) ON DELETE CASCADE,
    FOREIGN KEY (competition_id, team_id) REFERENCES club_competition_teams(competition_id, id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS club_competition_choices (
    competition_id TEXT NOT NULL,
    source TEXT NOT NULL,
    target TEXT NOT NULL,
    PRIMARY KEY (competition_id, source, target),
    FOREIGN KEY (competition_id, source) REFERENCES club_competition_entries(competition_id, member_id) ON DELETE CASCADE,
    FOREIGN KEY (competition_id, target) REFERENCES club_competition_entries(competition_id, member_id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS club_recruitment_knowledge (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1)),
    updated_at TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual'
  )`,
  `CREATE TABLE IF NOT EXISTS club_recruitment_contacts (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    image TEXT NOT NULL,
    link TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS club_recruitment_document (
    id INTEGER PRIMARY KEY CHECK(id=1),
    filename TEXT NOT NULL DEFAULT '',
    version INTEGER NOT NULL DEFAULT 0,
    revision TEXT NOT NULL DEFAULT '',
    imported_at TEXT
  )`,
];

const COLUMN_MIGRATIONS: ReadonlyArray<{ table: string; column: string; sql: string }> = [
  { table: "submissions", column: "member_id", sql: "ALTER TABLE submissions ADD COLUMN member_id TEXT" },
  { table: "club_notices", column: "photo", sql: "ALTER TABLE club_notices ADD COLUMN photo TEXT" },
  { table: "club_accounts", column: "real_name", sql: "ALTER TABLE club_accounts ADD COLUMN real_name TEXT" },
  { table: "club_accounts", column: "student_id", sql: "ALTER TABLE club_accounts ADD COLUMN student_id TEXT" },
  { table: "club_accounts", column: "must_change", sql: "ALTER TABLE club_accounts ADD COLUMN must_change INTEGER DEFAULT 0 NOT NULL" },
  { table: "club_competition_entries", column: "current_size", sql: "ALTER TABLE club_competition_entries ADD COLUMN current_size INTEGER CHECK(current_size BETWEEN 1 AND 3)" },
  { table: "club_competition_teams", column: "name", sql: "ALTER TABLE club_competition_teams ADD COLUMN name TEXT" },
  { table: "club_recruitment_knowledge", column: "source", sql: "ALTER TABLE club_recruitment_knowledge ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'" },
  { table: "club_projects", column: "track", sql: "ALTER TABLE club_projects ADD COLUMN track TEXT NOT NULL DEFAULT 'autonomous'" },
  { table: "club_projects", column: "stage", sql: "ALTER TABLE club_projects ADD COLUMN stage TEXT NOT NULL DEFAULT 'recruiting'" },
  { table: "club_projects", column: "looking_for", sql: "ALTER TABLE club_projects ADD COLUMN looking_for TEXT NOT NULL DEFAULT '[]'" },
  { table: "club_projects", column: "tech_stack", sql: "ALTER TABLE club_projects ADD COLUMN tech_stack TEXT NOT NULL DEFAULT ''" },
  { table: "club_projects", column: "is_public", sql: "ALTER TABLE club_projects ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1" },
  { table: "club_projects", column: "updated_at", sql: "ALTER TABLE club_projects ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''" },
];

const CREATE_INDEX_STATEMENTS: readonly string[] = [
  "CREATE UNIQUE INDEX IF NOT EXISTS one_response_per_visitor ON submissions (survey_id, visitor)",
  "CREATE UNIQUE INDEX IF NOT EXISTS one_response_per_member ON submissions(survey_id, member_id) WHERE member_id IS NOT NULL",
  "CREATE INDEX IF NOT EXISTS survey_completion_by_member ON submissions(member_id) WHERE member_id IS NOT NULL",
  "CREATE UNIQUE INDEX IF NOT EXISTS one_event_member ON club_attendance (notice_id, member_id)",
  "CREATE UNIQUE INDEX IF NOT EXISTS one_club_choice ON club_choices (source, target)",
  "CREATE UNIQUE INDEX IF NOT EXISTS one_club_account ON club_accounts (username)",
  "CREATE UNIQUE INDEX IF NOT EXISTS one_club_student_id ON club_accounts (student_id)",
  "CREATE INDEX IF NOT EXISTS club_competition_queue ON club_competition_entries(competition_id, team_size, joined_at, member_id)",
  "CREATE INDEX IF NOT EXISTS club_competition_team_roster ON club_competition_rosters(team_id)",
];

const DEFAULT_RECRUITMENT_KNOWLEDGE_SEEDS: readonly string[] = [
  `INSERT OR IGNORE INTO club_recruitment_knowledge(id, title, content, published, updated_at, source) VALUES
    ('joining','招新对象与时间','物联网社面向所有人招新，随时可以入会。具体入社手续请咨询社团管理员。',1,CURRENT_TIMESTAMP,'manual'),
    ('fee','入会会费','会费为 50 元。会费周期、缴费方式及其他费用安排尚未提供，请向社团管理员确认。',1,CURRENT_TIMESTAMP,'manual'),
    ('directions','社团探索方向','社团开展嵌入式与智能硬件、AI 与物联网应用、学生自主项目及竞赛实践。具体项目和招募安排以官网发布的信息为准。',1,CURRENT_TIMESTAMP,'manual'),
    ('website','官网功能与使用','官网 iotclubtc.com 提供能力测评、竞赛通知、互选组队、问卷、活动报名、往期活动分享和学生项目登记。成员功能供内部社员使用，账号由管理员开通。美赛只是竞赛之一。',1,CURRENT_TIMESTAMP,'manual'),
    ('contacts','入会与咨询渠道','招新栏目下方提供社长微信、社团公众号、财政部部长微信和咨询群四个入口。入会流程可联系社长，会费缴纳方式可咨询财政部部长，最新社团资讯可查看公众号。',1,CURRENT_TIMESTAMP,'manual')`,
];

const DEFAULT_RECRUITMENT_CONTACTS_SEEDS: readonly string[] = [
  `INSERT OR IGNORE INTO club_recruitment_contacts(id, title, description, image, link, updated_at) VALUES
    ('president','社长微信','入会流程、社团方向与一般咨询','/recruitment/president.jpg','https://u.wechat.com/EEL2ezf_MHObdXFlEp0st9s?s=2',CURRENT_TIMESTAMP),
    ('official','社团公众号','关注社团资讯与活动动态','/recruitment/official.jpg','http://weixin.qq.com/r/mp/ciedhUvE7BaTrQ-m93Jg',CURRENT_TIMESTAMP),
    ('treasury','财政部部长微信','会费缴纳方式与财务咨询','/recruitment/treasury.png','https://u.wechat.com/EOiLei_hzeBMp8XG1x0xf3Q?s=2',CURRENT_TIMESTAMP),
    ('group','咨询群','入群咨询，群二维码可由管理员更新','/recruitment/group.png','https://weixin.qq.com/g/AQYAAElZiLd84fg1j9JIIvNdC8sP0WQmwupYB-4gPujY4f4fNX909oYqPkPOWXno',CURRENT_TIMESTAMP)`,
];

const initializedByDb = new WeakMap<object, Promise<void>>();

async function getExistingTables(db: SchemaDatabase): Promise<Set<string>> {
  const res = await db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all<{ name: string }>();
  return new Set((res?.results ?? []).map((row) => row.name));
}

async function getTableColumns(db: SchemaDatabase, table: string): Promise<Set<string>> {
  const res = await db.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>();
  return new Set((res?.results ?? []).map((row) => row.name));
}

async function bootstrapSchema(db: SchemaDatabase): Promise<void> {
  const existingTables = await getExistingTables(db);
  const hadKnowledgeTable = existingTables.has("club_recruitment_knowledge");
  const hadContactsTable = existingTables.has("club_recruitment_contacts");

  for (const sql of CREATE_TABLE_STATEMENTS) {
    await db.prepare(sql).run();
  }

  const columnsCache = new Map<string, Set<string>>();
  for (const migration of COLUMN_MIGRATIONS) {
    if (!existingTables.has(migration.table)) continue;
    let columns = columnsCache.get(migration.table);
    if (!columns) {
      columns = await getTableColumns(db, migration.table);
      columnsCache.set(migration.table, columns);
    }
    if (columns.has(migration.column)) continue;
    try {
      await db.prepare(migration.sql).run();
      columns.add(migration.column);
    } catch (error) {
      if (!/duplicate column name/i.test(String(error))) throw error;
    }
  }

  for (const sql of CREATE_INDEX_STATEMENTS) {
    await db.prepare(sql).run();
  }

  if (!hadKnowledgeTable) {
    for (const sql of DEFAULT_RECRUITMENT_KNOWLEDGE_SEEDS) {
      await db.prepare(sql).run();
    }
  }

  if (!hadContactsTable) {
    for (const sql of DEFAULT_RECRUITMENT_CONTACTS_SEEDS) {
      await db.prepare(sql).run();
    }
  }

  await db.prepare("INSERT OR IGNORE INTO club_recruitment_document(id) VALUES(1)").run();
  await ensureDeveloperAccount(db);
  await ensureMatchingDemoPool(db);
}

export function ensureSchema(db: SchemaDatabase): Promise<void> {
  let pending = initializedByDb.get(db);
  if (!pending) {
    pending = bootstrapSchema(db).catch((error) => {
      initializedByDb.delete(db);
      throw error;
    });
    initializedByDb.set(db, pending);
  }
  return pending;
}
