'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto'),crm=require('./crm-counter'),policy=require('./access-policy');
const test=crm.config({}),live=crm.config({CRM_MODE:'live',CRM_DATA_KEY:crypto.randomBytes(32).toString('hex')});
a.equal(test.mode,'test');a.equal(crm.config({CRM_MODE:'live'}),null);a.equal(crm.config({CRM_MODE:'live',CRM_DATA_KEY:'a'.repeat(64)}),null);
a.equal(crm.phone('۰۹۱۲-۱۲۳۴۵۶۷'),'09121234567');a.equal(crm.phone('+989121234567'),'09121234567');a.equal(crm.phone('bad'),null);
const sample={requestId:crypto.randomUUID(),name:'مشتری آزمایشی 12',phone:'09000000012',channel:'walkin',services:[{kind:'mashhad',count:2,amount:8000000,description:'discard'},{kind:'visa',count:1,amount:2000000}]};
a.equal(crm.clean(sample,'test').total,10000000);a.equal(crm.clean(sample,'test').services[0].description,'');
for(const bad of [{name:'واقعی'},{phone:'09121234567'},{channel:'bad'},{services:[]},{services:[{kind:'air',count:1,amount:-1}]},{services:[{kind:'air',count:1,amount:1.5}]},{requestId:'bad'}])a.equal(crm.clean({...sample,...bad},'test'),null);
a.equal(crm.clean({...sample,name:'نمونه',phone:'09121234567'},'live'),null);
a.ok(crm.clean({...sample,name:'نمونه',phone:'09121234567',consent:true},'live'));
const personal={name:'نمونه',phone:'09121234567'},encrypted=crm.seal(live,personal);
a.ok(!encrypted.includes(personal.phone));a.deepEqual(crm.open(live,encrypted),personal);a.notEqual(crm.seal(live,personal),encrypted);
a.throws(()=>crm.open({...live,key:crypto.randomBytes(32)},encrypted));a.equal(crm.lookup(live,personal.phone),crm.lookup(live,personal.phone));a.notEqual(crm.lookup(live,personal.phone),personal.phone);
for(const role of ['owner','manager','sales'])a.ok(policy.allowed(role,'crm.write'));
for(const role of ['accountant','site_manager','passenger'])a.equal(policy.allowed(role,'crm.read'),false);
const clients=new Map(),cases=new Map(),audits=[];let tx=0;
const pool={query:async(sql)=>{a.match(sql,/^(CREATE|ALTER) /);return {rows:[]}},connect:async()=>({release(){},query:async(sql,v=[])=>{
 if(sql==='BEGIN'){tx++;return {rows:[]}}if(sql==='COMMIT'||sql==='ROLLBACK'||sql.startsWith('SELECT pg_advisory'))return {rows:[]};
 if(sql.startsWith('SELECT id,customer_id,request_hash'))return {rows:cases.has(v[1])?[cases.get(v[1])]:[]};
 if(sql.startsWith('SELECT id FROM crm_customers WHERE id='))return {rowCount:clients.has(v[0])&&clients.get(v[0]).mode===v[1]?1:0};
 if(sql.startsWith('SELECT id FROM crm_customers WHERE mode='))return {rows:[...clients.values()].filter(x=>x.mode===v[0]&&x.phone===v[1])};
 if(sql.startsWith('INSERT INTO crm_customers')){clients.set(v[0],{id:v[0],mode:v[1],phone:v[2]});return {rowCount:1}}
 if(sql.startsWith('INSERT INTO crm_cases')){cases.set(v[2],{id:v[0],customer_id:v[4],request_hash:v[3]});return {rowCount:1}}
 if(sql.startsWith('INSERT INTO staff_audit')){audits.push(v);return {rowCount:1}}
 throw Error(sql);
}})};
(async()=>{const owner={id:crypto.randomUUID(),role:'owner'};a.deepEqual(await crm.create(pool,{role:'accountant'},test,sample),{forbidden:true});a.equal(tx,0);
const first=await crm.create(pool,owner,test,sample);a.ok(first.id);a.equal(first.reused,false);a.equal(clients.size,1);a.equal(cases.size,1);
a.equal((await crm.create(pool,owner,test,sample)).id,first.id);a.deepEqual(await crm.create(pool,owner,test,{...sample,channel:'phone'}),{conflict:true});
a.deepEqual(await crm.create(pool,owner,test,{...sample,requestId:crypto.randomUUID()}),{duplicate:true});
const next=await crm.create(pool,owner,test,{...sample,requestId:crypto.randomUUID(),customerId:first.customerId});a.equal(next.customerId,first.customerId);a.equal(clients.size,1);a.equal(cases.size,2);a.equal(audits.length,3);

a.equal(crm.normalizeName('علي‌ كريمي'),'علی کریمی');
const trip={destination:'مشهد',hotel:'هتل آزمایشی',date:'۱۴۰۵/۱۰/۰۲',companions:['همسفر آزمایشی 23']};
a.deepEqual(crm.cleanTrip(trip,'test'),{...trip,date:'1405/10/02'});
a.equal(crm.cleanTrip({...trip,companions:['نام واقعی']},'test'),null);
a.equal(crm.cleanTrip({...trip,date:'1405/10/31'},'test'),null);
a.equal(crm.clean({...sample,name:'نمونه',phone:'09121234567',trip},'live'),null);
a.equal(crm.clean({...sample,trip},'test').trip.companions.length,1);
const record={id:crypto.randomUUID(),customer_id:crypto.randomUUID(),payload:crm.seal(test,{name:'مشتری آزمایشی 12',phone:'09000000012'}),trip_details:crm.seal(test,crm.cleanTrip(trip,'test')),services:crm.seal(test,sample.services),quoted_toman:10000000,status:'draft',employee:'sample',channel:'walkin'};
let queries=0;const histPool={query:async(sql,v)=>{if(/^(CREATE|ALTER) /.test(sql))return {rows:[]};queries++;a.equal(v[0],'test');return {rows:[record]}}};
a.equal(await crm.historySearch(histPool,{role:'accountant'},test,'آزمایشی',null),null);a.equal(queries,0);
const found=await crm.historySearch(histPool,owner,test,'همسفر آزمایشی 23',null);a.equal(found.items.length,1);a.deepEqual(found.items[0].matchedNames,['همسفر آزمایشی 23']);a.equal(found.items[0].trip.date,'1405/10/02');
a.equal((await crm.historySearch(histPool,owner,test,'مشتری آزمایشی',null)).items.length,1);
a.equal((await crm.historySearch(histPool,owner,test,'نام دیگر',null)).items.length,0);
a.equal(await crm.historySearch(histPool,owner,test,'ا',null),null);
const many=Array.from({length:201},()=>({...record,id:crypto.randomUUID()}));const pagePool={query:async(sql)=>({rows:/^(CREATE|ALTER) /.test(sql)?[]:many})};
const page=await crm.historySearch(pagePool,owner,test,'آزمایشی',null);a.equal(page.items.length,200);a.equal(page.nextCursor,many[199].id);
console.log('CRM validation, encryption, roles, mocked transaction and travel history checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
