import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, randomUUID, pbkdf2Sync } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export async function initializeLocalLogin() {
  const root = resolve('.');
  if (process.env.RENDER === 'true' || process.env.NODE_ENV === 'production' || /^\/(opt|var|etc)(\/|$)/.test(root)) {
    throw new Error('This helper is for a local development copy only.');
  }
  const folder = resolve('.local-dev');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const configFile = resolve(folder, 'login.json');
  let config;
  try { config = JSON.parse(readFileSync(configFile, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    config = { adminPassword: randomBytes(24).toString('base64url') };
    writeFileSync(configFile, JSON.stringify(config, null, 2), { mode: 0o600, flag: 'wx' });
  }
  if (typeof config.adminPassword !== 'string' || config.adminPassword.length < 16) throw new Error('Invalid local admin configuration.');
  process.env.SQLITE_PATH = resolve(folder, 'club.sqlite');
  process.env.ADMIN_PASSWORD = config.adminPassword;
  process.env.MEMBER_AUTH_MODE = 'password';
  const { env } = await import(pathToFileURL(resolve('scripts/render/environment.mjs')).href);
  const db = env.DB; // Existing adapter creates the SQLite file and applies project migrations.
  const username = 'developer';
  const existing = db.prepare('SELECT id FROM club_accounts WHERE username=?').bind(username).first();
  if (!existing) {
    const salt = randomUUID() + randomUUID();
    const digest = pbkdf2Sync('123456', salt, 100000, 32, 'sha256').toString('hex');
    db.prepare('INSERT INTO club_accounts(id,username,salt,password_hash,created_at,real_name,student_id,must_change) VALUES(?,?,?,?,?,?,?,1)')
      .bind(randomUUID(), username, salt, digest, new Date().toISOString(), '本地开发者', 'LOCALDEV001').run();
  }
  console.log('\n本地成员账号：developer');
  console.log(existing ? '账号已存在，保留当前密码，不会重置。' : '初始密码：123456（首次登录须修改）');
  console.log('本地管理员入口：http://localhost:3000/surveys');
  console.log('本地管理员口令：' + config.adminPassword);
  console.log('本地数据库：' + process.env.SQLITE_PATH);
  console.log('此配置仅用于当前本地副本。\n');
  return { db, config, isNew: !existing };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await initializeLocalLogin();
}
