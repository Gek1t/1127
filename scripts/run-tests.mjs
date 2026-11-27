import {Miniflare} from 'miniflare';
import {build} from 'esbuild';
import {readFile,mkdir,readdir} from 'node:fs/promises';
await mkdir('outputs',{recursive:true});
await build({stdin:{contents:`import {GET,POST,PUT,DELETE} from './app/api/[[...path]]/route.ts';export default {fetch(request){return ({GET,POST,PUT,DELETE}[request.method]||GET)(request)}};`,resolveDir:process.cwd()},outfile:'outputs/test-worker.mjs',bundle:true,format:'esm',platform:'browser',external:['cloudflare:workers','node:net']});
const password='test-only-ephemeral-password';
const mf=new Miniflare({modules:true,scriptPath:'outputs/test-worker.mjs',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],bindings:{ADMIN_PASSWORD:password},cf:false});
try{
 const db=await mf.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter((name)=>name.endsWith('.sql')).sort()){
   for(const stmt of (await readFile('drizzle/'+file,'utf8')).split('--> statement-breakpoint')){
     if(stmt.trim()) await db.prepare(stmt).run();
   }
 }
 globalThis.fetch=(url,init)=>mf.dispatchFetch(url,init);
 process.env.TEST_URL='http://local.test';process.env.TEST_ADMIN_PASSWORD=password;
 await import('./smoke-test.mjs');
}finally{await mf.dispose();}
