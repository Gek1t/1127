// Uses an isolated disposable survey; requires a running local instance.
import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://127.0.0.1:4173';
const password=process.env.TEST_ADMIN_PASSWORD;
if(!password)throw Error('Set TEST_ADMIN_PASSWORD before running');
let cookie='';
async function call(path,method='GET',body,withCookie=true){const r=await fetch(base+'/api/'+path,{method,headers:{...(withCookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});if(withCookie)for(const c of r.headers.getSetCookie()){const pair=c.split(';')[0];cookie=cookie.split('; ').filter(x=>!x.startsWith(pair.split('=')[0]+'=')).concat(pair).filter(Boolean).join('; ');}return {status:r.status,data:await r.json()};}
await call('surveys');
assert.equal((await call('admin/surveys','GET',undefined,false)).status,401);
assert.equal((await call('auth','POST',{password:'incorrect'})).status,401);
assert.equal((await call('auth','POST',{password})).status,200);
const types=['single','multiple','rating','date','select','text'];
const questions=types.map(type=>({id:type,title:type,type,required:true,options:['A','B'],max:5}));
const survey={title:'Automated smoke test',description:'Disposable test',category:'test',status:'published',questions,version:1};
let id;
try{
 const created=await call('admin/surveys','POST',survey);assert.equal(created.status,201);id=created.data.id;
 assert.equal((await call('surveys/'+id)).status,200);
 assert.equal((await call('surveys/'+id+'/submit','POST',{version:1,answers:{}})).status,400);
 const answers={single:'A',multiple:['A','B'],rating:4,date:'2026-11-06',select:'B',text:'A useful answer'};
 assert.equal((await call('surveys/'+id+'/submit','POST',{version:1,answers:{...answers,date:'2026-02-30'}})).status,400);
 assert.equal((await call('surveys/'+id+'/submit','POST',{version:99,answers})).status,409);
 const results=await Promise.all([call('surveys/'+id+'/submit','POST',{version:1,answers}),call('surveys/'+id+'/submit','POST',{version:1,answers})]);
 assert.deepEqual(results.map(x=>x.status).sort(),[201,409]);
 const responses=await call('admin/responses?survey='+id);assert.equal(responses.data.total,1);assert.deepEqual(responses.data.rows[0].answers,answers);
 assert.equal((await call('admin/surveys/'+id,'PUT',{...survey,questions:questions.slice(1)})).status,409);
 assert.equal((await call('admin/surveys/'+id,'PUT',{...survey,status:'closed'})).status,200);
 assert.equal((await call('surveys/'+id)).status,404);
 assert.equal((await call('admin/surveys/'+id,'PUT',{...survey,status:'draft',version:1})).status,409);
 assert.equal((await call('admin/responses?survey='+id,'GET',undefined,false)).status,401);
 console.log('PASS: permissions, login, all 6 question types, required validation, date validation, stale version, concurrent deduplication, persisted answers, structural lock, close survey, optimistic locking.');
}finally{if(id)assert.equal((await call('admin/surveys/'+id,'DELETE')).status,200);await call('auth','DELETE');}
