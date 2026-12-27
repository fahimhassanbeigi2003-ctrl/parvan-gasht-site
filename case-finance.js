'use strict';
const crm=require('./crm-counter');
const profit=require('./assets/profit-v1');
const rules=require('./live-inquiry-rules');
const ready=new WeakMap();
async function init(pool){
 if(!ready.has(pool))ready.set(pool,(async()=>{
  await crm.init(pool);
  await pool.query(`CREATE TABLE IF NOT EXISTS crm_financial_history(
   case_id uuid NOT NULL REFERENCES crm_cases(id),revision integer NOT NULL CHECK(revision>0),
   data jsonb NOT NULL,actor uuid NOT NULL REFERENCES staff_accounts(id),
   created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(case_id,revision))`);
 })().catch(error=>{ready.delete(pool);throw error}));
 return ready.get(pool);
}
// Select exactly one revision for reporting. Unapproved quotes have no financial effect.
const latest=`FROM crm_cases c LEFT JOIN LATERAL (
 SELECT revision,data,created_at FROM crm_financial_history
 WHERE case_id=c.id ORDER BY revision DESC LIMIT 1
) h ON true WHERE c.mode='live'`;
async function queue(pool,cfg){
 await init(pool);
 const {rows}=await pool.query(`SELECT c.id,c.created_at,c.quoted_toman,c.trip_details,c.channel,
 h.revision,h.data,h.created_at AS updated_at ${latest} ORDER BY c.created_at DESC`);
 return rows.map(({trip_details,quoted_toman,...item})=>{
  const trip=trip_details?crm.open(cfg,trip_details):{};
  return {...item,source:'crm',quoted:Number(quoted_toman),trip:{hotel:trip?.hotel||trip?.destination||'کانتر'}};
 });
}
async function booked(pool){
 await init(pool);
 return (await pool.query(`SELECT c.id,c.created_at,h.data,jsonb_build_object('hotel','کانتر مشتریان') AS trip
  ${latest} AND h.revision IS NOT NULL`)).rows;
}
async function balances(pool,items){
 if(!items.length)return;
 await init(pool);
 const {rows}=await pool.query(`SELECT c.id,h.data ${latest} AND c.id=ANY($1::uuid[]) AND h.revision IS NOT NULL`,[items.map(x=>x.id)]);
 const amounts=new Map(rows.map(x=>[x.id,profit.calculate(x.data)]));
 for(const item of items){
  const q=amounts.get(item.id);
  if(q)item.account={netRevenue:q.netRevenue,received:q.netReceived,outstanding:q.outstanding,profit:q.profit};
 }
}
async function save(pool,id,revision,input,actor){
 const data=profit.clean(input);
 if(!data||!rules.idValid(id)||!rules.idValid(actor)||!Number.isSafeInteger(revision)||revision<0)return null;
 await init(pool);
 const result=await pool.query(`INSERT INTO crm_financial_history(case_id,revision,data,actor)
 SELECT c.id,$2::integer+1,$3::jsonb,$4 FROM crm_cases c
 WHERE c.id=$1 AND c.mode='live' AND $2::integer=COALESCE(
  (SELECT max(revision) FROM crm_financial_history WHERE case_id=c.id),0)
 ON CONFLICT(case_id,revision) DO NOTHING RETURNING revision`,[id,revision,JSON.stringify(data),actor]);
 return result.rows.length?{id,revision:revision+1,data,summary:profit.calculate(data)}:null;
}
async function history(pool,id){
 if(!rules.idValid(id))return null;
 await init(pool);
 return (await pool.query('SELECT revision,data,actor,created_at FROM crm_financial_history WHERE case_id=$1 ORDER BY revision DESC LIMIT 50',[id])).rows;
}
module.exports={queue,booked,balances,save,history};
