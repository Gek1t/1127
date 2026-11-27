// Prepare a standalone Cloudflare Worker deployment after npm run build.
import {readFile,writeFile} from 'node:fs/promises';
const id=process.argv[2];
if(!id||!/^[0-9a-f-]{36}$/i.test(id))throw Error('Usage: node scripts/configure-deploy.mjs YOUR_D1_DATABASE_ID');
const config=JSON.parse(await readFile('dist/server/wrangler.json','utf8'));
config.name='iot-club-platform';config.vars={...config.vars,MEMBER_AUTH_MODE:'password'};config.d1_databases=[{binding:'DB',database_name:'formora-db',database_id:id,migrations_dir:'../../drizzle'}];config.workers_dev=true;
await writeFile('dist/server/wrangler.json',JSON.stringify(config,null,2));
console.log('Standalone deployment configuration ready. Repeat after each build.');
