'use strict';
const crypto=require('node:crypto');
const calendar=require('./passenger-rules');
const vault=require('./inquiry-passengers');
const {phone}=require('./crm-counter');
const rules=require('./live-inquiry-rules');
const kinds={rail:'قطار',air:'پرواز',domestic:'تور داخلی',foreign:'تور خارجی'};
const digest=token=>crypto.createHash('sha256').update('desk:'+token).digest('hex');
const initialized=new WeakMap();
function init(pool){
 if(!initialized.has(pool))initialized.set(pool,pool.query(`
  CREATE TABLE IF NOT EXISTS service_requests(
   id uuid PRIMARY KEY, token_hash text UNIQUE NOT NULL, payload jsonb NOT NULL,
   status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','reviewed','closed')),
   revision integer NOT NULL DEFAULT 1, history jsonb NOT NULL DEFAULT '[]',
   created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
  )`).catch(e=>{initialized.delete(pool);throw e;}));
 return initialized.get(pool);
}
function clean(b){
 if(!b||!rules.tokenValid(b.token)||b.consent!==true||typeof b.kind!=='string'||!Object.hasOwn(kinds,b.kind))return null;
 const city=x=>typeof x==='string'&&/^[\p{L}][\p{L} ‌-]{1,49}$/u.test(x.trim())?x.trim():null;
 const origin=city(b.origin),destination=city(b.destination);
 const mobile=typeof b.mobile==='string'&&phone(b.mobile);
 const date=typeof b.date==='string'&&b.date.length<=10&&calendar.parseDate(b.date);
 if(!date||calendar.str(date)<calendar.str(calendar.jalali(new Date())))return null;
 if(!origin||!destination||origin===destination||!mobile||!Number.isInteger(b.count)||b.count<1||b.count>50)return null;
 return {service:kinds[b.kind],origin,destination,date:calendar.str(date),count:b.count,mobile};
}
async function create(pool,cfg,token,data){
 await init(pool);
 const id=crypto.randomUUID();
 const result=await pool.query(`INSERT INTO service_requests(id,token_hash,payload)
 SELECT $1,$2,$3 WHERE (SELECT count(*) FROM service_requests WHERE created_at>now()-interval '24 hours')<100
 ON CONFLICT(token_hash) DO NOTHING RETURNING id`,[id,digest(token),vault.seal(cfg,'desk:'+id,data)]);
 if(result.rows.length)return {reference:id};
 const row=(await pool.query('SELECT id,payload FROM service_requests WHERE token_hash=$1',[digest(token)])).rows[0];
 if(!row)return {capacity:true};
 const saved=vault.open(cfg,'desk:'+row.id,row.payload);
 return JSON.stringify(saved)===JSON.stringify(data)?{reference:row.id}:{conflict:true};
}
async function track(pool,token){
 await init(pool);
 const row=(await pool.query('SELECT id,status,updated_at FROM service_requests WHERE token_hash=$1',[digest(token)])).rows[0];
 return row?{reference:row.id,status:row.status,updatedAt:row.updated_at,serviceRequest:true}:null;
}
async function list(pool,cfg,offset=0){
 await init(pool);
 const result=await pool.query("SELECT id,status,revision,payload FROM service_requests ORDER BY (status='closed'),updated_at DESC,id LIMIT 51 OFFSET $1",[offset]);
 return result.rows.map(({id,status,revision,payload})=>({id,status,revision,...vault.open(cfg,'desk:'+id,payload)}));
}
async function review(pool,b,actor){
 if(!rules.transition(b.from,b.to))return null;
 await init(pool);
 return (await pool.query(`UPDATE service_requests SET status=$2,revision=revision+1,updated_at=now(),
 history=history||jsonb_build_array(jsonb_build_object('from',status,'to',$2::text,'actor',$5::text,'at',now()))
 WHERE id=$1 AND revision=$3 AND status=$4 RETURNING id,status,revision`,[b.id,b.to,b.revision,b.from,actor])).rows[0];
}
module.exports={clean,create,list,track,review};
