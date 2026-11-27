import { fileURLToPath } from 'node:url';

const [command, ...args] = process.argv.slice(2);
if (command !== 'build' && command !== 'start') throw Error('Expected build or start.');

process.env.IOT_RENDER = '1';
if (command === 'start') {
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 16)
    throw Error('Set ADMIN_PASSWORD to a password of at least 16 characters.');
  if (process.env.RENDER === 'true') process.env.VINEXT_TRUST_PROXY = '1';
  const { env } = await import('./environment.mjs');
  env.DB;
}

const cli = new URL('../../node_modules/vinext/dist/cli.js', import.meta.url);
process.argv = [process.execPath, fileURLToPath(cli), command, ...args];
await import(cli.href);
