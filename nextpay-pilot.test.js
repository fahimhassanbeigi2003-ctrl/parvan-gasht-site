'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto'),p=require('./nextpay-pilot');
const owner={id:crypto.randomUUID(),role:'owner'},other={id:crypto.randomUUID(),role:'sales'},id=crypto.randomUUID(),tid=crypto.randomUUID(),key=crypto.randomUUID(),cfg={enabled:true,key};
const req={requestId:id,amount:1000,confirmed:true};
a.equal(p.config({NEXTPAY_API_KEY:key}).enabled,false);a.equal(p.config({NEXTPAY_PILOT:'enabled',NEXTPAY_API_KEY:key}).enabled,true);
for(const b of [{...req,amount:999},{...req,amount:10001},{...req,amount:1000.5},{...req,confirmed:false}])a.ok(!p.valid(b));
const url=new URL('https://parvangashtcaspian.ir/api/payments/nextpay/callback?order_id='+id+'&trans_id='+tid+'&amount=1000');
a.deepEqual(p.callbackParams(url),{orderId:id,transactionId:tid,amount:1000});
const duplicate=new URL(url);duplicate.searchParams.append('amount','1000');a.equal(p.callbackParams(duplicate),null);
let row=null,created=0,verified=0,audit=0;
async function query(sql,args=[]){
 if(sql.startsWith('CREATE TABLE')||['BEGIN','COMMIT','ROLLBACK'].includes(sql)||sql.startsWith('SELECT pg_advisory'))return {rows:[]};
 if(sql.startsWith('SELECT COUNT'))return {rows:[{n:row?1:0}]};
 if(sql.startsWith('SELECT * FROM nextpay_pilot WHERE id='))return {rows:row&&row.id===args[0]&&(!sql.includes('transaction_id=$2')||row.transaction_id===args[1])?[{...row}]:[]};
 if(sql.startsWith('INSERT INTO nextpay_pilot')){row={id:args[0],actor:args[1],amount:args[2],state:'creating'};return {rows:[{...row}]};}
 if(sql.startsWith('UPDATE nextpay_pilot SET transaction_id')){row={...row,transaction_id:args[1],state:'pending'};return {rows:[{...row}]};}
 if(sql.startsWith("UPDATE nextpay_pilot SET state='verified'")){row={...row,reference:args[1],state:'verified'};return {rows:[]};}
 if(sql.startsWith("UPDATE nextpay_pilot SET state='needs_review'")){row.state='needs_review';return {rows:[]};}
 if(sql.startsWith('INSERT INTO staff_audit')){audit++;return {rows:[]};}throw Error(sql);
}
const pool={query,connect:async()=>({query,release(){}})};
const provider={create:async({orderId,toman})=>{a.equal(orderId,id);a.equal(toman,1000);created++;return {transactionId:tid};},verify:async({orderId,transactionId,toman})=>{verified++;return {verified:true,orderId,transactionId,toman,reference:'1234567890'};}};
(async()=>{
 a.equal((await p.create(pool,other,req,cfg,provider)).error,'forbidden');
 a.equal((await p.create(pool,owner,req,{enabled:false},provider)).error,'pilot_disabled');
 const x=await p.create(pool,owner,req,cfg,provider);a.equal(x.item.state,'pending');a.equal(x.item.redirect,'https://nextpay.org/nx/gateway/payment/'+tid);a.equal(created,1);
 a.equal((await p.create(pool,owner,req,cfg,provider)).reused,true);a.equal(created,1);
 a.equal((await p.create(pool,owner,{...req,requestId:crypto.randomUUID()},cfg,provider)).error,'pilot_limit');
 const cb=p.callbackParams(url);
 a.equal((await p.verify(pool,{...cb,amount:1001},cfg,provider)).error,'mismatch');a.equal(verified,0);
 a.equal((await p.verify(pool,{...cb,transactionId:crypto.randomUUID()},cfg,provider)).error,'mismatch');
 a.equal((await p.verify(pool,cb,cfg,{verify:async()=>({verified:false,code:-2})})).error,'not_verified');a.equal(row.state,'pending');
 a.equal((await p.verify(pool,cb,{...cfg,enabled:false},provider)).verified,true);a.equal(verified,1);a.equal(audit,1);
 a.equal((await p.verify(pool,cb,cfg,provider)).reused,true);a.equal(verified,1);a.equal(audit,1);
 console.log('NextPay pilot: owner-only create, disabled flag, bounds, exact callback, idempotency, provider verification and replay tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
