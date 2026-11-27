import {readFile,readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const files=(await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort();
// Wrangler's migration registry ensures already-applied migrations are skipped.
const path='dist/server/wrangler.json';const config=JSON.parse(await readFile(path,'utf8'));config.d1_databases[0].migrations_dir='../../drizzle';
const {writeFile}=await import('node:fs/promises');await writeFile(path,JSON.stringify(config,null,2));
const r=spawnSync(process.execPath,['--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','d1','migrations','apply','DB','--local','--config',path,'--persist-to','.wrangler/state'],{stdio:'inherit',env:process.env});process.exit(r.status||0);
