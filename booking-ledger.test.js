'use strict';
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {PGlite}=require('@electric-sql/pglite');
const pricing=require('./pricing'),finance=require('./demo-finance'),contract=require('./demo-contract');
async function run(){
 const db=new PGlite();
 const pool={async query(sql,args){
  const r=await db.query(sql,args);
  return {...r,rowCount:r.rows.length||r.affectedRows};
 }};
 try{
  await pool.query("CREATE TABLE demo_bookings(id uuid primary key, created_at timestamptz default now(),status text,total_toman bigint,trip jsonb)");
  await pricing.init(pool);
  await finance.init(pool);
  await contract.init(pool);
  const hotel=(await pricing.list(pool)).find(h=>h.id==='mortazavi');
  const q=pricing.quote(hotel,2,2,2);
  const id=randomUUID();
  await pool.query("INSERT INTO demo_bookings(id,status,total_toman,trip) VALUES($1,'pending_review',$2,$3)",[id,q.total,JSON.stringify({hotel:hotel.id,train:2,count:2,nights:2})]);
  assert.equal(await finance.record(pool,id,'deposit'),null);
  await pool.query("UPDATE demo_bookings SET status='confirmed' WHERE id=$1",[id]);
  const booking=await finance.get(pool,id);
  const digest=contract.hash(contract.snapshot(booking));
  assert.ok(await contract.accept(pool,booking,digest));
  assert.equal(await finance.record(pool,id,'balance'),null);
  assert.equal((await finance.record(pool,id,'deposit')).paid,q.deposit);
  assert.equal((await finance.record(pool,id,'deposit')).remaining,q.remainder);
  assert.equal((await finance.record(pool,id,'balance')).state,'settled');
  assert.equal((await finance.record(pool,id,'balance')).paid,q.total);
  assert.equal((await pool.query('SELECT * FROM demo_payments')).rows.length,2);
  console.log('Isolated booking, contract, deposit, settlement and duplicate checks passed',q);
 }finally{await db.close()}
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
