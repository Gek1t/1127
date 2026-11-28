import {env} from 'cloudflare:workers';
import { ensureSchema } from "../../../lib/ensure-schema";
import { requestClient } from "../../../lib/request-client";
import { buildClearCookie, buildSessionCookie, isAccountAdmin, isOriginAllowed } from "../../../lib/request-security";
import {seedSurveys,validateSurvey,validateAnswers} from '../../lib';
export const dynamic='force-dynamic';
function json(data:any,status=200,headers:any={}){return Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});}
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
function cookie(req:Request,name:string){return req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';}
const parsed=(r:any)=>({...r,questions:JSON.parse(r.questions),createdAt:r.created_at,updatedAt:r.updated_at});
async function handle(req:Request){
 const db=env.DB!;const u=new URL(req.url);const p=u.pathname.split('/').filter(Boolean).slice(1);const method=req.method;
 try{
 if(!db)return json({error:'数据库未配置'},503);
 await ensureSchema(db);
 if(method!=='GET'&&!isOriginAllowed(req,u))return json({error:'请求来源无效'},403);
 if(Number(req.headers.get('content-length')||0)>200000)return json({error:'请求过大'},413);
 const readBody=async()=>{const raw=await req.text();if(raw.length>200000)throw Error('请求过大');return JSON.parse(raw);};
 const session=cookie(req,'formora_session');
 const resolveAdmin=async()=>{
  const sessionAdmin=session?await db.prepare('SELECT token FROM sessions WHERE token=? AND expires>?').bind(await hash(session),Date.now()).first():null;
  if(sessionAdmin)return true;
  const memberCookie=cookie(req,'iot_member');
  const memberSession=memberCookie?await db.prepare('SELECT account_id FROM club_sessions WHERE token=? AND expires>?').bind(await hash(memberCookie),Date.now()).first<{account_id:string}>():null;
  return !!(await isAccountAdmin(db,memberSession?.account_id));
 };
 if(p[0]==='auth'){
 if(method==='GET')return json({admin:await resolveAdmin()});
 if(method==='DELETE'){if(session)await db.prepare('DELETE FROM sessions WHERE token=?').bind(await hash(session)).run();return json({ok:true},200,{'Set-Cookie':buildClearCookie('formora_session',req,u)});}
 if(method!=='POST')return json({error:'方法不支持'},405);
 const password=(env as any).ADMIN_PASSWORD;if(!password)return json({error:'管理员口令尚未配置，请按部署文档设置 ADMIN_PASSWORD'},503);
 const key=await hash('login:'+ requestClient(req, env.RENDER_RUNTIME));
 await db.prepare('INSERT INTO attempts(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset<? THEN 1 ELSE count+1 END, reset=CASE WHEN reset<? THEN excluded.reset ELSE reset END').bind(key,Date.now()+900000,Date.now(),Date.now()).run();
 const attempt:any=await db.prepare('SELECT count FROM attempts WHERE key=?').bind(key).first();if(attempt.count>10)return json({error:'登录尝试过多，请 15 分钟后重试'},429);
 const b=await readBody();if(typeof b.password!=='string'||await hash(b.password)!==await hash(password))return json({error:'管理员口令不正确'},401);
 const token=crypto.randomUUID()+crypto.randomUUID();await db.batch([db.prepare('DELETE FROM sessions WHERE expires<?').bind(Date.now()),db.prepare('INSERT INTO sessions(token,expires) VALUES(?,?)').bind(await hash(token),Date.now()+28800000),db.prepare('DELETE FROM attempts WHERE key=?').bind(key)]);
 return json({ok:true},200,{'Set-Cookie':buildSessionCookie('formora_session',token,28800,req,u)});
 }
 if(p[0]==='admin'){
 if(!(await resolveAdmin()))return json({error:'请先登录管理员账号'},401);
 if(p[1]==='seed'&&method==='POST'){
 const now=new Date().toISOString();await db.batch(seedSurveys.map(s=>db.prepare('INSERT OR IGNORE INTO surveys(id,title,description,category,status,questions,created_at,updated_at,version) VALUES(?,?,?,?,?,?,?,?,1)').bind(s.id,s.title,s.description,s.category,s.status,JSON.stringify(s.questions),now,now)));return json({ok:true});
 }
 if(p[1]==='responses'&&method==='GET'){
 const s:any=await db.prepare('SELECT * FROM surveys WHERE id=?').bind(u.searchParams.get('survey')).first();if(!s)return json({error:'问卷不存在'},404);
 const page=Math.max(1,Number(u.searchParams.get('page'))||1);const rows=await db.prepare('SELECT id,answers,created_at FROM submissions WHERE survey_id=? ORDER BY created_at DESC LIMIT 100 OFFSET ?').bind(s.id,(page-1)*100).all();
 const total:any=await db.prepare('SELECT COUNT(*) AS count FROM submissions WHERE survey_id=?').bind(s.id).first();return json({survey:parsed(s),rows:rows.results.map((r:any)=>({...r,answers:JSON.parse(r.answers)})),total:total.count,page});
 }
 if(p[1]==='surveys'){
 if(method==='GET'){const rows=await db.prepare('SELECT s.*, (SELECT COUNT(*) FROM submissions WHERE survey_id=s.id) AS count FROM surveys s ORDER BY created_at DESC').all();return json(rows.results.map(parsed));}
 if(method==='POST'||method==='PUT'){
 const b=await readBody();validateSurvey(b);const now=new Date().toISOString();
 if(method==='POST'){const id=crypto.randomUUID();await db.prepare('INSERT INTO surveys(id,title,description,category,status,questions,created_at,updated_at,version) VALUES(?,?,?,?,?,?,?,?,1)').bind(id,b.title.trim(),b.description,b.category||'未分类',b.status,JSON.stringify(b.questions),now,now).run();return json({id},201);}
 const old:any=await db.prepare('SELECT * FROM surveys WHERE id=?').bind(p[2]||'').first();if(!old)return json({error:'问卷不存在'},404);
 const count:any=await db.prepare('SELECT COUNT(*) AS n FROM submissions WHERE survey_id=?').bind(old.id).first();
 if(count.n>0&&JSON.stringify(JSON.parse(old.questions))!==JSON.stringify(b.questions))return json({error:'已有提交的问卷不能修改题目结构；请复制为新问卷'},409);
 const structureChanged=JSON.stringify(JSON.parse(old.questions))!==JSON.stringify(b.questions);
 const result=await db.prepare('UPDATE surveys SET title=?,description=?,category=?,status=?,questions=?,updated_at=?,version=version+1 WHERE id=? AND version=? AND (?=0 OR NOT EXISTS(SELECT 1 FROM submissions WHERE survey_id=?))').bind(b.title.trim(),b.description,b.category,b.status,JSON.stringify(b.questions),now,old.id,b.version,structureChanged?1:0,old.id).run();if(!result.meta.changes)return json({error:'问卷已被其他窗口修改，请刷新后重试'},409);return json({ok:true});
 }
 if(method==='DELETE'){await db.batch([db.prepare('DELETE FROM submissions WHERE survey_id=?').bind(p[2]),db.prepare('DELETE FROM surveys WHERE id=?').bind(p[2])]);return json({ok:true});}
 }
 return json({error:'接口不存在'},404);
 }
 if(p[0]==='surveys'&&method==='GET'){
 if(p[1]){const s:any=await db.prepare("SELECT * FROM surveys WHERE id=? AND status='published'").bind(p[1]).first();return s?json(parsed(s)):json({error:'问卷不存在或已关闭'},404);}
 const rows=await db.prepare("SELECT * FROM surveys WHERE status='published' ORDER BY created_at DESC").all();return json(rows.results.map(parsed));
 }
 if(p[0]==='surveys'&&p[2]==='submit'&&method==='POST'){
 const s:any=await db.prepare("SELECT * FROM surveys WHERE id=? AND status='published'").bind(p[1]).first();if(!s)return json({error:'问卷已关闭或不存在'},404);
 const b=await readBody();if(b.version!==s.version)return json({error:'问卷已更新，请刷新后重新填写'},409);validateAnswers(parsed(s),b.answers);
 let visitor=cookie(req,'formora_visitor');if(!/^[a-f0-9-]{36}$/.test(visitor))visitor=crypto.randomUUID();
 const memberToken = cookie(req, 'iot_member');
 const passwordMode = (env as any).MEMBER_AUTH_MODE !== 'chatgpt';
 const proxySecret = (env as any).IDENTITY_PROXY_SECRET;
 const member = passwordMode && memberToken ? await db.prepare(
   "SELECT account_id FROM club_sessions WHERE token=? AND expires>?",
 ).bind(await hash(memberToken), Date.now()).first<{ account_id: string }>() : null;
 const proxyIdentity = !passwordMode && (!proxySecret || req.headers.get('x-identity-proxy-secret') === proxySecret)
   ? req.headers.get('oai-authenticated-user-id') : null;
 const memberId = member?.account_id ?? proxyIdentity;
 const visitorHash = await hash(visitor);
 try {
   const result = await db.prepare(
     "INSERT INTO submissions(id,survey_id,visitor,answers,created_at,member_id) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM surveys WHERE id=? AND version=? AND status='published')",
   ).bind(crypto.randomUUID(), s.id, visitorHash, JSON.stringify(b.answers), new Date().toISOString(), memberId, s.id, b.version).run();
   if (!result.meta.changes) return json({error:'问卷已更新或关闭，请刷新'},409);
 } catch (e) {
   if (String(e).includes('UNIQUE')) return json({error:'你已经提交过这份问卷，感谢参与'},409);
   throw e;
 }
 return json({ok:true},201,{'Set-Cookie':buildSessionCookie('formora_visitor',visitor,31536000,req,u)});
 }
 return json({error:'接口不存在'},404);
 }catch(e){const message=e instanceof Error?e.message:'请求失败';if(/D1|SQLITE|database|syntax/i.test(message)){console.error(e);return json({error:'服务器暂时无法处理请求，请稍后重试'},500);}return json({error:message||'请求格式错误'},400);}
}
async function GET(req:Request){const res=await handle(req);if(!/^[a-f0-9-]{36}$/.test(cookie(req,'formora_visitor'))){const u=new URL(req.url);res.headers.append('Set-Cookie',buildSessionCookie('formora_visitor',crypto.randomUUID(),31536000,req,u));}return res;}
export {GET,handle as POST,handle as PUT,handle as DELETE};
