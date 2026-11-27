import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

class Prepared {
  constructor(statement, args = []) {
    this.statement = statement;
    this.args = args;
  }

  bind(...args) {
    return new Prepared(this.statement, args);
  }

  first() {
    return this.statement.get(...this.args) ?? null;
  }

  all() {
    return { results: this.statement.all(...this.args), success: true };
  }

  run() {
    const { changes } = this.statement.run(...this.args);
    return { success: true, meta: { changes: Number(changes) } };
  }
}

function transaction(db, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function openDatabase() {
  const filename = resolve(process.env.SQLITE_PATH || '.render-data/club.sqlite');
  mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    const folder = resolve('drizzle');
    transaction(db, () => {
      db.exec('CREATE TABLE IF NOT EXISTS _render_migrations (name TEXT PRIMARY KEY NOT NULL)');
      const applied = db.prepare('SELECT 1 FROM _render_migrations WHERE name = ?');
      const mark = db.prepare('INSERT INTO _render_migrations(name) VALUES (?)');
      for (const filename of readdirSync(folder).filter((name) => name.endsWith('.sql')).sort()) {
        if (applied.get(filename)) continue;
        db.exec(readFileSync(resolve(folder, filename), 'utf8'));
        mark.run(filename);
      }
    });
    return {
      prepare: (sql) => new Prepared(db.prepare(sql)),
      batch: (statements) => transaction(db, () => statements.map((statement) => statement.run())),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

let database;
export const env = {
  get DB() {
    return database ??= openDatabase();
  },
  get ADMIN_PASSWORD() {
    return process.env.ADMIN_PASSWORD;
  },
  get DASHSCOPE_API_KEY() { return process.env.DASHSCOPE_API_KEY; },
  get QWEN_BASE_URL() { return process.env.QWEN_BASE_URL; },
  get QWEN_MODEL() { return process.env.QWEN_MODEL; },
  MEMBER_AUTH_MODE: 'password',
  RENDER_RUNTIME: true,
};
