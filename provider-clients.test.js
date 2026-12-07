'use strict';
const a=require('node:assert/strict'),{nextpay,kavenegar}=require('./provider-clients');
const key='11111111-2222-4333-8444-555555555555',transactionId='12345678-1234-4234-8234-123456789012',orderId='booking-test',toman=2400000;
(async()=>{
 let calls=0;const mock=async(url,opts)=>{calls++;a.equal(opts.redirect,'error');const f=opts.body;a.equal(f.get('currency'),'IRT');a.equal(f.get('amount'),String(toman));a.equal(f.get('api_key'),key);if(url.endsWith('/token')){a.equal(f.get('order_id'),orderId);a.equal(f.get('auto_verify'),null);return {ok:true,json:async()=>({code:-1,trans_id:transactionId})};}a.equal(f.get('trans_id'),transactionId);return {ok:true,json:async()=>({code:0,order_id:orderId,amount:toman,Shaparak_Ref_Id:'123456789'})};};
 await a.rejects(()=>nextpay({key,fetcher:mock}).create({orderId,toman}),/payment_disabled/);a.equal(calls,0);
 const p=nextpay({key,enabled:true,fetcher:mock});a.equal((await p.create({orderId,toman})).transactionId,transactionId);a.equal((await p.verify({orderId,toman,transactionId})).verified,true);a.equal(calls,2);
 const wrong=nextpay({key,enabled:true,fetcher:async()=>({ok:true,json:async()=>({code:0,order_id:orderId,amount:1,Shaparak_Ref_Id:'123'})})});await a.rejects(()=>wrong.verify({orderId,toman,transactionId}),/verification_mismatch/);
 await a.rejects(()=>p.create({orderId,toman:0}),/invalid_order/);
 const sms=kavenegar({key:'testkey123456789012345',enabled:true,fetcher:async(url,opts)=>{a.ok(url.endsWith('/verify/lookup.json'));a.equal(opts.body.get('template'),'login-test');a.equal(opts.body.get('token'),'123456');return {ok:true,json:async()=>({return:{status:200},entries:[{messageid:123}]})};}});a.equal((await sms.lookup({receptor:'09120000000',template:'login-test',token:'123456'})).messageId,123);
 await a.rejects(()=>kavenegar({}).lookup({receptor:'09120000000',template:'login-test',token:'123456'}),/sms_disabled/);
})().catch(e=>{console.error(e);process.exitCode=1;});
