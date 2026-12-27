'use strict';
const crypto=require('node:crypto'),policy=require('./access-policy'),dates=require('./assets/inquiry-v2');
const services=['mashhad','domestic','international','visa','rail','air','bus','hotel','other'];
const channels=['walkin','phone','instagram','referral','website','other'];
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const digits=s=>String(s??'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
const phone=s=>{const x=digits(s).replace(/[\s-]/g,'').replace(/^(?:\+98|0098)/,'0');return /^09\d{9}$/.test(x)?x:null;};
const str=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():null;
function config(env=process.env){const mode=env.CRM_MODE==='live'?'live':'test';const raw=env.CRM_DATA_KEY;if(mode==='live'&&(!/^[a-f0-9]{64}$/i.test(raw??'')||/^([a-f0-9])\1{63}$/i.test(raw)))return null;return {mode,key:mode==='live'?Buffer.from(raw,'hex'):null};}

function normalizeName(x){return String(x??'').normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f\u0670]/g,'').replace(/[\u200c\u200d\s]+/g,' ').trim().toLowerCase();}
function cleanTrip(b,mode){
 if(b===undefined)return undefined;
 if(!b||typeof b!=='object'||Array.isArray(b)||!Array.isArray(b.companions)||b.companions.length>30)return null;
 const destination=str(b.destination??'',100),hotel=str(b.hotel??'',100),date=typeof b.date==='string'||b.date===undefined?dates.date(b.date??''):null;
 if(destination===null||hotel===null||date===null)return null;
 const companions=[];
 for(const raw of b.companions){const name=str(raw,100);if(!name||normalizeName(name).length<2||(mode==='test'&&!/^همسفر آزمایشی [0-9]{1,6}$/.test(name)))return null;companions.push(name);}
 if(mode==='test'&&((destination&&!['مشهد','کیش','استانبول','وان','سایر'].includes(destination))||(hotel&&hotel!=='هتل آزمایشی')))return null;
 const identity=b.identity===undefined?undefined:mode==='live'?require('./inquiry-passengers').cleanCounter(b.identity,date):null;if(identity===null)return null;
 return {destination,hotel,date,companions:identity?identity.people.slice(1).map(p=>p.first+' '+p.last):companions,...(identity?{identity}:{})};
}
function matchName(q,name){return normalizeName(name).includes(normalizeName(q));}
async function historySearch(pool,actor,cfg,query,cursor){
 if(!policy.allowed(actor.role,'crm.read'))return null;
 const q=normalizeName(query),number=phone(query);if(q.length<2||q.length>100||(cursor!=null&&!uuid(cursor)))return null;
 await init(pool);
 const sql="SELECT c.id,c.customer_id,c.channel,c.services,c.trip_details,c.quoted_toman,c.status,c.created_at,a.username AS employee,u.payload FROM crm_cases c JOIN crm_customers u ON u.id=c.customer_id AND u.mode=c.mode JOIN staff_accounts a ON a.id=c.created_by WHERE c.mode=$1 AND ($2::uuid IS NULL OR c.id<$2::uuid) ORDER BY c.id DESC LIMIT 201";
 const rows=(await pool.query(sql,[cfg.mode,cursor??null])).rows;
 const items=[];for(const r of rows.slice(0,200)){const customer=open(cfg,r.payload),trip=r.trip_details?open(cfg,r.trip_details):{companions:[],destination:'',hotel:'',date:''};const matches=number?(customer.phone===number?[customer.name]:[]):[customer.name,...trip.companions].filter(n=>matchName(q,n));if(matches.length)items.push({...caseView(cfg,r),matchedNames:matches,phone:customer.phone});}
 return {items,nextCursor:rows.length>200?rows[199].id:null};
}
function caseView(cfg,r){return {id:r.id,customerId:r.customer_id,name:open(cfg,r.payload).name,channel:r.channel,services:open(cfg,r.services),trip:r.trip_details?open(cfg,r.trip_details):null,total:Number(r.quoted_toman),status:r.status,employee:r.employee,created_at:r.created_at};}

function clean(b,mode){
 if(!b||!uuid(b.requestId)||!Array.isArray(b.services)||b.services.length<1||b.services.length>10||!channels.includes(b.channel))return null;
 const lines=[];let total=0;
 for(const x of b.services){if(!x||!services.includes(x.kind)||!Number.isSafeInteger(x.count)||x.count<1||x.count>100||!Number.isSafeInteger(x.amount)||x.amount<0||x.amount>1000000000000)return null;const desc=str(x.description??'',200);if(desc===null)return null;total+=x.amount;if(!Number.isSafeInteger(total))return null;lines.push({kind:x.kind,count:x.count,amount:x.amount,description:mode==='live'?desc:''});}
 const name=str(b.name,100),p=phone(b.phone),customerId=b.customerId??null;
 if(customerId!==null&&!uuid(customerId))return null;
 if(mode==='live'&&!customerId&&(!name||!p||b.consent!==true))return null;
 if(mode==='test'&&!customerId&&(!/^مشتری آزمایشی [0-9]{1,6}$/.test(name??'')||!/^090000[0-9]{5}$/.test(p??'')))return null;
 const trip=cleanTrip(b.trip,mode);if(trip===null)return null;if(mode==='live'&&trip?.companions.length&&b.consent!==true)return null;return {requestId:b.requestId,customerId,name:customerId?null:name,phone:customerId?null:p,channel:b.channel,services:lines,total,...(trip===undefined?{}:{trip})};
}
function keyFor(cfg,purpose='encrypt'){return crypto.createHmac('sha256',cfg.key).update('parvan-crm-v1:'+purpose).digest();}
function seal(cfg,data){if(cfg.mode==='test')return JSON.stringify(data);const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',keyFor(cfg),iv);c.setAAD(Buffer.from('parvan-crm-customer-v1'));const ct=Buffer.concat([c.update(JSON.stringify(data),'utf8'),c.final()]);return JSON.stringify({iv:iv.toString('hex'),tag:c.getAuthTag().toString('hex'),ct:ct.toString('base64')});}
function open(cfg,value){const p=typeof value==='string'?JSON.parse(value):value;if(cfg.mode==='test')return p;const d=crypto.createDecipheriv('aes-256-gcm',keyFor(cfg),Buffer.from(p.iv,'hex'));d.setAAD(Buffer.from('parvan-crm-customer-v1'));d.setAuthTag(Buffer.from(p.tag,'hex'));return JSON.parse(Buffer.concat([d.update(Buffer.from(p.ct,'base64')),d.final()]).toString('utf8'));}
function lookup(cfg,p){return cfg.mode==='test'?p:crypto.createHmac('sha256',keyFor(cfg,'lookup')).update('phone-v1:'+p).digest('hex');}
const ready=new WeakMap();
function init(pool){if(!ready.has(pool)){const p=(async()=>{
 await pool.query("CREATE TABLE IF NOT EXISTS crm_customers (id UUID PRIMARY KEY, mode TEXT NOT NULL CHECK(mode IN ('test','live')), phone_key TEXT NOT NULL, payload JSONB NOT NULL, created_by UUID NOT NULL REFERENCES staff_accounts(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(mode,phone_key))");
 await pool.query("CREATE TABLE IF NOT EXISTS crm_cases (id UUID PRIMARY KEY, mode TEXT NOT NULL CHECK(mode IN ('test','live')), request_id UUID NOT NULL, request_hash TEXT NOT NULL, customer_id UUID NOT NULL REFERENCES crm_customers(id), channel TEXT NOT NULL, services JSONB NOT NULL, quoted_toman BIGINT NOT NULL CHECK(quoted_toman>=0), status TEXT NOT NULL DEFAULT 'draft' CHECK(status='draft'), created_by UUID NOT NULL REFERENCES staff_accounts(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(mode,request_id))");
 await pool.query("ALTER TABLE crm_cases ADD COLUMN IF NOT EXISTS trip_details JSONB");
 await pool.query("CREATE INDEX IF NOT EXISTS crm_cases_customer_idx ON crm_cases(customer_id,created_at DESC)");
 })().catch(e=>{ready.delete(pool);throw e});ready.set(pool,p);}return ready.get(pool);}
const view=(cfg,r)=>({id:r.id,...open(cfg,r.payload),created_at:r.created_at});
async function search(pool,actor,cfg,value){if(!policy.allowed(actor.role,'crm.read'))return null;const p=phone(value);if(!p)return null;await init(pool);const r=(await pool.query('SELECT id,payload,created_at FROM crm_customers WHERE mode=$1 AND phone_key=$2',[cfg.mode,lookup(cfg,p)])).rows[0];return r?view(cfg,r):null;}
async function list(pool,actor,cfg,id){if(!policy.allowed(actor.role,'crm.read'))return null;if(id&&!uuid(id))return null;await init(pool);const q='SELECT c.id,c.customer_id,c.channel,c.services,c.trip_details,c.quoted_toman,c.status,c.created_at,a.username AS employee,u.payload FROM crm_cases c JOIN crm_customers u ON u.id=c.customer_id AND u.mode=c.mode JOIN staff_accounts a ON a.id=c.created_by WHERE c.mode=$1';const rows=(await pool.query(q+(id?' AND c.customer_id=$2':'')+' ORDER BY c.created_at DESC LIMIT 100',id?[cfg.mode,id]:[cfg.mode])).rows;return rows.map(r=>caseView(cfg,r));}
async function create(pool,actor,cfg,input){
 if(!policy.allowed(actor.role,'crm.write'))return {forbidden:true};
 const b=clean(input,cfg.mode);if(!b)return {invalid:true};
 const requiresIdentity=cfg.mode==='live'&&process.env.PASSENGER_REGISTRATION==='enabled'&&(b.trip?.destination==='مشهد'||b.services.some(x=>x.kind==='mashhad'));if(requiresIdentity&&(!b.trip?.identity||input.consent!==true))return {invalid:true};
 if(b.trip?.identity&&!b.customerId&&(b.phone!==b.trip.identity.phone||normalizeName(b.name)!==normalizeName(b.trip.identity.people[0].first+' '+b.trip.identity.people[0].last)))return {invalid:true};
 const hash=(cfg.mode==='live'?crypto.createHmac('sha256',keyFor(cfg,'request')):crypto.createHash('sha256')).update(JSON.stringify(b)).digest('hex');await init(pool);const club=b.trip?.identity?.birthdayOptIn?require('./birthday-club'):null,clubCfg=club?.config();if(clubCfg)await club.init(pool);const c=await pool.connect();
 try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(168317551)');
 const old=(await c.query('SELECT id,customer_id,request_hash FROM crm_cases WHERE mode=$1 AND request_id=$2',[cfg.mode,b.requestId])).rows[0];
 if(old){await c.query('COMMIT');return old.request_hash===hash?{id:old.id,customerId:old.customer_id,reused:true}:{conflict:true};}
 let customerId=b.customerId;
 if(customerId){if(b.trip?.identity){const existing=(await c.query('SELECT id,payload FROM crm_customers WHERE id=$1 AND mode=$2',[customerId,cfg.mode])).rows[0];if(!existing){await c.query('ROLLBACK');return {invalid:true};}const p=open(cfg,existing.payload);if(p.phone!==b.trip.identity.phone||normalizeName(p.name)!==normalizeName(b.trip.identity.people[0].first+' '+b.trip.identity.people[0].last)){await c.query('ROLLBACK');return {invalid:true};}}else if(!(await c.query('SELECT id FROM crm_customers WHERE id=$1 AND mode=$2',[customerId,cfg.mode])).rowCount){await c.query('ROLLBACK');return {invalid:true};}}
 else{const k=lookup(cfg,b.phone);const existing=(await c.query('SELECT id FROM crm_customers WHERE mode=$1 AND phone_key=$2',[cfg.mode,k])).rows[0];if(existing){await c.query('ROLLBACK');return {duplicate:true};}
 customerId=crypto.randomUUID();await c.query('INSERT INTO crm_customers(id,mode,phone_key,payload,created_by) VALUES($1,$2,$3,$4::jsonb,$5)',[customerId,cfg.mode,k,seal(cfg,{name:b.name,phone:b.phone}),actor.id]);await c.query("INSERT INTO staff_audit(actor,action,target) VALUES($1,'crm.customer.create',$2)",[actor.id,customerId]);}
 const id=crypto.randomUUID();await c.query('INSERT INTO crm_cases(id,mode,request_id,request_hash,customer_id,channel,services,quoted_toman,created_by,trip_details) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10::jsonb)',[id,cfg.mode,b.requestId,hash,customerId,b.channel,seal(cfg,b.services),b.total,actor.id,b.trip?seal(cfg,b.trip):null]);await c.query("INSERT INTO staff_audit(actor,action,target) VALUES($1,'crm.case.draft',$2)",[actor.id,id]);if(clubCfg)await club.enroll(c,clubCfg,b.trip.identity);await c.query('COMMIT');return {id,customerId,reused:false};
 }catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
module.exports={init,config,clean,phone,seal,open,lookup,search,list,create,services,channels,normalizeName,cleanTrip,historySearch};
