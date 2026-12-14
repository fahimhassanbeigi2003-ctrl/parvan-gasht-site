'use strict';
// Deliberately excludes actual inquiries, receipts, bank pilot, staff accounts and public rate tables.
const statements=[
 ['crm_cases',"mode='test'"],['crm_customers',"mode='test'"],['office_test_entries','TRUE'],
 ['demo_payments','TRUE'],['demo_contract_acceptances','TRUE'],['demo_bookings','TRUE']
];
async function run(pool,actor,confirmed=false){
 if(actor.role!=='owner')return null;const c=await pool.connect();try{
 await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(168317551)');await c.query('SELECT pg_advisory_xact_lock(168317422)');
 const counts={};
 for(const [table,where] of statements){
  const exists=(await c.query('SELECT to_regclass($1) AS table',['public.'+table])).rows[0]?.table;
  if(!exists){counts[table]=0;continue;}
  if(confirmed){const x=await c.query('DELETE FROM '+table+' WHERE '+where);counts[table]=x.rowCount;}
  else counts[table]=Number((await c.query('SELECT COUNT(*) AS n FROM '+table+' WHERE '+where)).rows[0].n);
 }
 if(confirmed)await c.query("INSERT INTO staff_audit(actor,action,target) VALUES($1,'maintenance.synthetic.purge',$2)",[actor.id,actor.id]);
 await c.query('COMMIT');return {counts,deleted:confirmed};
 }catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
module.exports={run,statements};