'use strict';
const profit=require('./assets/profit-v1'),inquiries=require('./live-inquiries'),rules=require('./live-inquiry-rules'),historical=require('./assets/historical-analytics-v1');
const cases=require('./case-finance'),crm=require('./crm-counter');
const initPromises=new WeakMap();
function init(pool){
 if(!initPromises.has(pool)){const p=(async()=>{
  await inquiries.init(pool);
  await pool.query("CREATE TABLE IF NOT EXISTS inquiry_cost_sheets (inquiry_id UUID PRIMARY KEY REFERENCES travel_inquiries(id), revision INTEGER NOT NULL CHECK(revision>0), data JSONB NOT NULL, updated_by UUID NOT NULL REFERENCES staff_accounts(id), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  await pool.query("CREATE TABLE IF NOT EXISTS inquiry_cost_history (inquiry_id UUID NOT NULL REFERENCES inquiry_cost_sheets(inquiry_id), revision INTEGER NOT NULL, data JSONB NOT NULL, actor UUID NOT NULL REFERENCES staff_accounts(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(inquiry_id,revision))");
 })().catch(e=>{initPromises.delete(pool);throw e;});initPromises.set(pool,p);}
 return initPromises.get(pool);
}
function row(x){return {...x,summary:x.data?profit.calculate(x.data):null};}
async function list(pool){
 await init(pool);const r=await pool.query("SELECT i.id,i.trip,i.status,i.created_at,s.revision,s.data,s.updated_at FROM travel_inquiries i LEFT JOIN inquiry_cost_sheets s ON s.inquiry_id=i.id WHERE i.status='reviewed' OR s.inquiry_id IS NOT NULL ORDER BY i.created_at DESC LIMIT 100");const cfg=crm.config();
 const extra=cfg?.mode==='live'?await cases.queue(pool,cfg):[];
 return [...extra,...r.rows].map(row);
}
async function report(pool){
 await init(pool);const r=await pool.query("SELECT i.id,i.trip,i.created_at,s.data FROM inquiry_cost_sheets s JOIN travel_inquiries i ON i.id=s.inquiry_id");
 if(crm.config()?.mode==='live')r.rows.push(...await cases.booked(pool));
 const totals={count:0,complete:0,incomplete:0,lossCount:0,netRevenue:0,received:0,outstanding:0,completeRevenue:0,completeCost:0,completeProfit:0};const hotels=new Map(),periods={weeks:new Map(),months:new Map(),years:new Map()};
 const persian=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
 function addPeriod(x,q){const d=new Date(x.created_at);if(!Number.isFinite(d.getTime()))return;const p=Object.fromEntries(persian.formatToParts(d).map(k=>[k.type,k.value])),date=p.year+'/'+p.month+'/'+p.day,w=historical.week(date);for(const [mode,key,label] of [['years',p.year,p.year],['months',p.year+'/'+p.month,p.year+'/'+p.month],['weeks',w?.key,w?.label]]){if(!key)continue;const m=periods[mode],b=m.get(key)||{key,label,count:0,complete:0,incomplete:0,sale:0,received:0,outstanding:0,cost:0,gross:0};b.count++;b.sale+=q.netRevenue;b.received+=q.netReceived;b.outstanding+=q.outstanding;if(q.profit===null)b.incomplete++;else{b.complete++;b.cost+=q.cost;b.gross+=q.profit;}m.set(key,b);}}

 for(const x of r.rows){const q=profit.calculate(x.data);if(!q)continue;addPeriod(x,q);totals.count++;totals.netRevenue+=q.netRevenue;totals.received+=q.netReceived;totals.outstanding+=q.outstanding;if(q.profit===null){totals.incomplete++;continue;}totals.complete++;totals.completeRevenue+=q.netRevenue;totals.completeCost+=q.cost;totals.completeProfit+=q.profit;if(q.profit<0)totals.lossCount++;const name=x.trip?.hotel??'نامشخص',h=hotels.get(name)||{hotel:name,count:0,profit:0,revenue:0};h.count++;h.profit+=q.profit;h.revenue+=q.netRevenue;hotels.set(name,h);}
 return {totals,hotels:[...hotels.values()].sort((a,b)=>b.profit-a.profit),periods:Object.fromEntries(Object.entries(periods).map(([k,v])=>[k,[...v.values()].sort((a,b)=>a.key.localeCompare(b.key))])),scope:'manual_inquiry_cost_sheets'};
}
async function save(pool,id,revision,data,actor){
 const v=profit.clean(data);if(!v||!rules.idValid(id)||!rules.idValid(actor)||!Number.isSafeInteger(revision)||revision<0)return null;
 await init(pool);const c=await pool.connect();try{await c.query('BEGIN');
 const i=(await c.query("SELECT status FROM travel_inquiries WHERE id=$1 FOR UPDATE",[id])).rows[0];if(!i){await c.query('ROLLBACK');return null;}
 const old=(await c.query("SELECT revision FROM inquiry_cost_sheets WHERE inquiry_id=$1 FOR UPDATE",[id])).rows[0];
 if((old?.revision??0)!==revision||(!old&&i.status!=='reviewed')){await c.query('ROLLBACK');return null;}
 const next=revision+1;await c.query("INSERT INTO inquiry_cost_sheets(inquiry_id,revision,data,updated_by) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(inquiry_id) DO UPDATE SET revision=EXCLUDED.revision,data=EXCLUDED.data,updated_by=EXCLUDED.updated_by,updated_at=now()",[id,next,JSON.stringify(v),actor]);
 await c.query("INSERT INTO inquiry_cost_history(inquiry_id,revision,data,actor) VALUES($1,$2,$3::jsonb,$4)",[id,next,JSON.stringify(v),actor]);await c.query('COMMIT');return {id,revision:next,data:v,summary:profit.calculate(v)};
 }catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
async function history(pool,id){if(!rules.idValid(id))return null;await init(pool);const r=await pool.query("SELECT revision,data,actor,created_at FROM inquiry_cost_history WHERE inquiry_id=$1 ORDER BY revision DESC LIMIT 50",[id]);return r.rows.map(row);}
module.exports={init,list,report,save,history};
