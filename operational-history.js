'use strict';
// A single explicitly promoted source archive. No artificial phone numbers, no duplicate imports.
const crypto=require('node:crypto'),crm=require('./crm-counter'),h=require('./assets/historical-analytics-v1'),r=require('./assets/archive-review-v1'),m=require('./assets/mother-system-v1'),policy=require('./access-policy');
const limit=4000000;
const archiveId=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function config(){const c=crm.config();return c?.mode==='live'?c:null;}
function normalize(b){
 if(!b||!archiveId(b.archiveId)||!Number.isSafeInteger(b.revision)||b.revision<0||b.confirmed!==true||!Array.isArray(b.records)||!b.records.length||b.records.length>10000)return null;
 const records=[],seen=new Set();
 for(const x of b.records){
  if(!x||!['customers','office'].includes(x.kind)||typeof x.sheet!=='string'||x.sheet.length>150||!Number.isSafeInteger(x.row)||x.row<1||x.row>100000||!x.cells||typeof x.cells!=='object'||Array.isArray(x.cells))return null;
  const k=JSON.stringify([x.kind,x.sheet,x.row]);if(seen.has(k))return null;seen.add(k);
  const cells={};for(const [col,c] of Object.entries(x.cells)){if(!/^[A-Z]{1,3}$/.test(col)||!c||typeof c!=='object')return null;const v=c.value??null,f=c.formula??null;if(!(v===null||typeof v==='string'&&v.length<=12000||typeof v==='number'&&Number.isFinite(v)||typeof v==='boolean')||!(f===null||typeof f==='string'&&f.length<=12000))return null;cells[col]={value:v,formula:f};}
  records.push({kind:x.kind,sheet:x.sheet,row:x.row,candidate:x.candidate===true,cells});
 }
 const review=r.clean(records,b.review);if(!review)return null;
 const data=h.analyze(records);if(!data.profiles.length||!data.officeSheets.length)return null;
 return {records,review};
}
function sourceHash(cfg,records){return crypto.createHmac('sha256',cfg.key).update('operational-source-v1:').update(JSON.stringify(records)).digest('hex');}
function safeName(s){return String(s??'').replace(/[0-9۰-۹٠-٩]{10,}/g,'[شناسه محفوظ]');}
function projection(payload,role){
 const data=h.analyze(payload.records),review=payload.review,canCrm=policy.allowed(role,'crm.read'),canFinance=policy.allowed(role,'finance.read'),owner=role==='owner';
 const result={counts:{customers:payload.records.filter(x=>x.kind==='customers').length,office:payload.records.filter(x=>x.kind==='office').length}};
 if(canCrm){result.customers=data.profiles.map(p=>{const key=JSON.stringify(['customers',p.sheet,p.row]);return {key,sheet:p.sheet,row:p.row,name:owner?p.name:safeName(p.name),phone:review.mother.contacts[key]??null,people:p.people,registered:p.registered,outbound:p.outbound,returnDate:p.returnDate,hotel:p.hotel,...(canFinance?{financialComplete:p.financialComplete,gross:p.gross,outboundCost:p.outboundCost,inboundCost:p.inboundCost,hotelCost:p.hotelCost,sale:p.sale,received:p.received,balance:p.balance,confirmedRemaining:review.balances[key]?.remaining??null}:{})};});}
 if(canFinance){
 const office=r.entries(payload.records);
 result.office=office.map(e=>({...e,category:r.categories[review.office[e.id]||'unknown']}));
 result.supplementary=review.mother.expenses;
 result.periods=Object.fromEntries(['periods','years','datedMonths','weeks'].map(mode=>[mode,m.funding(r.summarize(payload.records,review,mode,'',{data,office}).rows,review.mother.expenses,mode)]));
 result.receivables=data.pending.map(p=>{const key=JSON.stringify(['customers',p.sheet,p.row]);return {key,sheet:p.sheet,row:p.row,name:safeName(p.name),historical:p.balance,confirmed:review.balances[key]?.remaining??null};});
 }
 return result;
}
async function init(pool){await pool.query("CREATE TABLE IF NOT EXISTS private_accounting_archives (id TEXT PRIMARY KEY, payload JSONB NOT NULL, owner_id UUID NOT NULL REFERENCES staff_accounts(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now())");await pool.query("CREATE TABLE IF NOT EXISTS private_archive_reviews (archive_id TEXT PRIMARY KEY REFERENCES private_accounting_archives(id), revision INTEGER NOT NULL CHECK(revision>0), payload JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");await pool.query("CREATE TABLE IF NOT EXISTS operational_history (id INTEGER PRIMARY KEY CHECK(id=1), archive_id TEXT NOT NULL REFERENCES private_accounting_archives(id), source_hash TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>=0), payload JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");}
async function read(pool,actor,cfg){if(!cfg||!['crm.read','finance.read'].some(p=>policy.allowed(actor.role,p)))return null;await init(pool);const x=(await pool.query('SELECT o.archive_id,o.revision,o.payload,COALESCE(r.revision,0) AS current_revision FROM operational_history o LEFT JOIN private_archive_reviews r ON r.archive_id=o.archive_id WHERE o.id=1')).rows[0];if(!x)return {active:false};if(x.current_revision!==x.revision)return {active:false,stale:true};return {active:true,revision:x.revision,...(actor.role==='owner'?{archiveId:x.archive_id}:{}),...projection(crm.open(cfg,x.payload),actor.role)};}
async function promote(pool,actor,cfg,b){
 if(!cfg||actor.role!=='owner')return {forbidden:true};
 const payload=normalize(b);if(!payload)return {invalid:true};const hash=sourceHash(cfg,payload.records);
 await init(pool);const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(168317610)');
 const archive=(await c.query('SELECT id FROM private_accounting_archives WHERE id=$1 AND owner_id=$2',[b.archiveId,actor.id])).rows[0];if(!archive){await c.query('ROLLBACK');return {invalid:true};}
 const old=(await c.query('SELECT archive_id,source_hash,revision FROM operational_history WHERE id=1 FOR UPDATE')).rows[0];
 if(old&&(old.archive_id!==b.archiveId||old.source_hash!==hash||old.revision>b.revision)){await c.query('ROLLBACK');return {conflict:true};}
 const rev=(await c.query('SELECT revision FROM private_archive_reviews WHERE archive_id=$1',[b.archiveId])).rows[0]?.revision??0;if(rev!==b.revision){await c.query('ROLLBACK');return {conflict:true};}
 await c.query('INSERT INTO operational_history(id,archive_id,source_hash,revision,payload) VALUES(1,$1,$2,$3,$4::jsonb) ON CONFLICT(id) DO UPDATE SET revision=EXCLUDED.revision,payload=EXCLUDED.payload,updated_at=now()',[b.archiveId,hash,b.revision,crm.seal(cfg,payload)]);
 await c.query("INSERT INTO staff_audit(actor,action,target) VALUES($1,'history.promote',$2)",[actor.id,actor.id]);await c.query('COMMIT');return {active:true,revision:b.revision,counts:{customers:payload.records.filter(x=>x.kind==='customers').length,office:payload.records.filter(x=>x.kind==='office').length}};
 }catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
module.exports={limit,config,normalize,projection,sourceHash,read,promote};