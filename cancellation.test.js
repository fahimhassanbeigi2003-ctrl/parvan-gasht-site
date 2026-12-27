'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {Readable}=require('node:stream');
const {PGlite}=require('@electric-sql/pglite');
const store=require('./live-inquiries');
const route=require('./live-inquiry-route');
async function test(){
 const db=new PGlite();
 const pool={async query(sql,args){
  const result=await db.query(sql,args);
  return {...result,rowCount:result.affectedRows};
 }};
 const token=crypto.randomBytes(32).toString('hex');
 const id=crypto.randomUUID();
 async function post(data,origin='https://parvangashtcaspian.ir'){
  const req=Readable.from([Buffer.from(JSON.stringify(data))]);
  req.method='POST';
  req.headers={origin,'content-type':'application/json'};
  let response;
  await route.handle(req,{}, {pathname:'/api/inquiries/cancel-request'},pool,
    (_,status,item)=>response={status,item});
  return response;
 }
 try{
  await store.init(pool);
  await pool.query("INSERT INTO travel_inquiries(id,token_hash,trip) VALUES($1,$2,'{}')",
    [id,crypto.createHash('sha256').update(token).digest('hex')]);
  assert.equal((await post({token},'https://example.org')).status,403);
  assert.equal((await post({token,id})).status,400);
  assert.equal((await post({token:'a'.repeat(64)})).status,404);
  assert.equal((await store.track(pool,token)).cancellationRequested,false);
  for(const result of await Promise.all([post({token}),post({token})])){
   assert.deepEqual(result,{status:200,item:{requested:true}});
  }
  assert.equal((await store.track(pool,token)).cancellationRequested,true);
  const [row]=(await store.list(pool)).items;
  assert.equal(row.status,'new');
  assert.equal(row.history.length,1);
  assert.equal(row.revision,2);
  assert.equal(await store.update(pool,{id,revision:1,from:'new',to:'closed'}),null);
  await store.update(pool,{id,revision:2,from:'new',to:'closed'});
  assert.equal((await store.list(pool)).items[0].history.length,2);
  await pool.query("UPDATE travel_inquiries SET history='[]' WHERE id=$1",[id]);
  assert.equal((await post({token})).status,409);
  console.log('Cancellation request and staff review passed');
 }finally{await db.close();}
}
test().catch(error=>{console.error(error.message);process.exitCode=1;});
