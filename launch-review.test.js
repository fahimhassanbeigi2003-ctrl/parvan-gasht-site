'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto'),vm=require('node:vm'),fs=require('node:fs'),office=require('./office-ledger'),policy=require('./access-policy'),{allowedPost}=require('./admin-origin');
const entry={requestId:crypto.randomUUID(),direction:'expense',category:'rent',method:'cash',amount:1250000,date:'۱۴۰۵۱۰۰۲',note:'آزمایشی'};
a.equal(office.clean(entry).date,'1405/10/02');
for(const bad of [{amount:-1},{amount:1.5},{direction:'income'},{category:'invalid'},{note:'نام واقعی'},{date:'1405/12/30'},{method:'card'}])a.equal(office.clean({...entry,...bad}),null);
a.deepEqual(office.totals([{...entry},{...entry,direction:'income',category:'test_income',method:'bank',amount:3000000}]),{income:3000000,expense:1250000,net:1750000,cash:-1250000,bank:3000000});
const owner={id:crypto.randomUUID(),role:'owner'},rows=new Map(),audits=[];
const pool={query:async sql=>{a.match(sql,/^CREATE /);return {rows:[]}},connect:async()=>({release(){},query:async(sql,v=[])=>{
if(['BEGIN','COMMIT','ROLLBACK'].includes(sql)||sql.startsWith('SELECT pg_advisory'))return {rows:[]};
if(sql.startsWith('SELECT id,actor,payload'))return {rows:rows.has(v[0])?[rows.get(v[0])]:[]};
if(sql.startsWith('INSERT INTO office_test_entries')){rows.set(v[1],{id:v[0],actor:v[2],payload:JSON.parse(v[3])});return {rowCount:1};}
if(sql.startsWith('INSERT INTO staff_audit')){audits.push(v);return {rowCount:1};}throw Error(sql);
}})};
const run=async()=>{
a.deepEqual(await office.create(pool,{role:'sales'},entry),{forbidden:true});
const x=await office.create(pool,owner,entry);a.ok(x.id);a.equal((await office.create(pool,owner,entry)).id,x.id);a.deepEqual(await office.create(pool,owner,{...entry,amount:2}),{conflict:true});a.equal(rows.size,1);a.equal(audits.length,1);
const savedEnv={STAFF_MODE:process.env.STAFF_MODE,STAFF_BOOTSTRAP_SECRET:process.env.STAFF_BOOTSTRAP_SECRET,NEXTPAY_API_KEY:process.env.NEXTPAY_API_KEY};
process.env.STAFF_MODE='enabled';delete process.env.STAFF_BOOTSTRAP_SECRET;delete process.env.NEXTPAY_API_KEY;
try{
 let actor=null;const fakeAccounts={session:async()=>actor},mod={exports:{}};
 const src=fs.readFileSync('staff-route.js','utf8');
 new vm.Script('(function(require,module,exports,process,Buffer){'+src+'\n})').runInThisContext()(name=>name==='./staff-accounts'?fakeAccounts:require(name),mod,mod.exports,process,Buffer);
 const route=mod.exports.handle,headers={origin:'https://parvangashtcaspian.ir','content-type':'application/json','sec-fetch-site':'same-origin'};
 async function req(path,method='GET',b={},h=headers){let status,data;const response={setHeader(){}};const request={method,headers:h,async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(b));}};const db={query:async sql=>{a.equal(sql,'SELECT 1 AS ok');return {rows:[{ok:1}]}}};await route(request,response,new URL(path,'http://local'),db,(_,n,d)=>{status=n;data=d;});return {status,data};}
 a.equal((await req('/api/staff/crm')).status,401);
 a.equal((await req('/api/staff/office-ledger','POST',entry,{...headers,origin:'https://example.invalid'})).status,403);
 a.equal((await req('/api/staff/office-ledger','POST',null)).status,400);
 actor={id:owner.id,role:'sales'};for(const p of ['accounts','accounting-archive','costs','office-ledger','launch-readiness','site-settings'])a.equal((await req('/api/staff/'+p)).status,403,p);
 actor={id:owner.id,role:'manager'};a.equal((await req('/api/staff/office-ledger','POST',entry)).status,403);a.equal((await req('/api/staff/launch-readiness')).status,403);
 actor={id:owner.id,role:'accountant'};for(const p of ['crm','accounts','accounting-archive','launch-readiness','site-settings'])a.equal((await req('/api/staff/'+p)).status,403,p);
 actor=owner;const ready=await req('/api/staff/launch-readiness');a.equal(ready.status,200);a.equal(ready.data.database,true);a.equal(ready.data.bootstrapClosed,true);a.equal(ready.data.paymentEnabled,false);a.equal(ready.data.reservationEnabled,false);a.equal(ready.data.nextpayKeyConfigured,false);a.equal(ready.data.credentialRotationVerified,false);
 }finally{for(const [k,v] of Object.entries(savedEnv)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
 console.log('Office journal math and replay, unauthorized/role/origin denial, owner readiness checks passed');
};run().catch(e=>{console.error(e);process.exitCode=1;});
