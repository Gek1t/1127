import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { closeSync, fsyncSync, openSync, unlinkSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const [databasePath, credentialsPath] = process.argv.slice(2);
if (!databasePath || !credentialsPath) {
  throw new Error('Usage: node rotate-shared-member-passwords.mjs <database> <new-private-output-file>');
}
const hash = (password, salt) =>
  pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
const db = new DatabaseSync(databasePath, { timeout: 5000 });
db.exec('BEGIN IMMEDIATE');
let createdOutput = false;
try {
  const rows = db.prepare('SELECT id, username, salt, password_hash FROM club_accounts').all();
  const accounts = rows.filter(({ salt, password_hash }) => hash('123456', salt) === password_hash);
  const update = db.prepare('UPDATE club_accounts SET salt=?, password_hash=?, must_change=1 WHERE id=?');
  const revoke = db.prepare('DELETE FROM club_sessions WHERE account_id=?');
  const credentials = accounts.map(({ id, username }) => {
    const password = randomBytes(18).toString('base64url');
    const salt = randomBytes(32).toString('hex');
    update.run(salt, hash(password, salt), id);
    revoke.run(id);
    return { username, password };
  });
  if (credentials.length) {
    const output = openSync(credentialsPath, 'wx', 0o600);
    createdOutput = true;
    try {
      writeFileSync(output, JSON.stringify(credentials, null, 2) + '\n');
      fsyncSync(output);
    } finally {
      closeSync(output);
    }
  }
  db.exec('COMMIT');
  console.log('Rotated member accounts:', credentials.length);
} catch (error) {
  db.exec('ROLLBACK');
  if (createdOutput) unlinkSync(credentialsPath);
  throw error;
} finally {
  db.close();
}
