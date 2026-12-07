'use strict';
// Private server-side transport only. No live route or automatic charge is enabled.
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const amount=x=>Number.isSafeInteger(x)&&x>0&&x<=10000000000;
const phone=x=>typeof x==='string'&&/^09[0-9]{9}$/.test(x);
const order=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(x);
const base='https://nextpay.org/nx/gateway/';
async function post(fetcher,url,fields){
 let r;try{r=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fields),redirect:'error',signal:AbortSignal.timeout(10000)});}catch{throw Error('provider_unreachable');}
 if(!r.ok)throw Error('provider_http_error');
 try{return await r.json();}catch{throw Error('provider_invalid_response');}
}
function nextpay({key,enabled=false,fetcher=globalThis.fetch}={}){
 function check(){if(enabled!==true||!uuid(key))throw Error('payment_disabled');}
 return {
 async create({orderId,toman}){
  check();if(!order(orderId)||!amount(toman))throw Error('invalid_order');
  const r=await post(fetcher,base+'token',{api_key:key,order_id:orderId,amount:String(toman),currency:'IRT',callback_uri:'https://parvangashtcaspian.ir/api/payments/nextpay/callback'});
  if(r?.code!==-1||!uuid(r.trans_id))throw Error('token_not_issued');
  return {transactionId:r.trans_id,redirect:base+'payment/'+r.trans_id};
 },
 async verify({orderId,transactionId,toman}){
  check();if(!order(orderId)||!uuid(transactionId)||!amount(toman))throw Error('invalid_order');
  const r=await post(fetcher,base+'verify',{api_key:key,trans_id:transactionId,amount:String(toman),currency:'IRT'});
  if(r?.code!==0)return {verified:false,code:Number.isInteger(r?.code)?r.code:null};
  if(r.order_id!==orderId||r.amount!==toman||typeof r.Shaparak_Ref_Id!=='string'||!/^\d{1,40}$/.test(r.Shaparak_Ref_Id))throw Error('verification_mismatch');
  return {verified:true,reference:r.Shaparak_Ref_Id,transactionId,orderId,toman};
 }
 };
}
function kavenegar({key,enabled=false,fetcher=globalThis.fetch}={}){
 function check(){if(enabled!==true||typeof key!=='string'||!/^[a-zA-Z0-9]{16,256}$/.test(key))throw Error('sms_disabled');}
 async function send(path,fields){check();const r=await post(fetcher,'https://api.kavenegar.com/v1/'+key+'/'+path+'.json',fields);if(r?.return?.status!==200||!Array.isArray(r.entries)||r.entries.length!==1||!Number.isSafeInteger(r.entries[0].messageid)||r.entries[0].messageid<=0)throw Error('sms_not_accepted');return {accepted:true,messageId:r.entries[0].messageid};}
 return {
 async sms({receptor,message,sender}){if(!phone(receptor)||typeof message!=='string'||!message.trim()||message.length>500||typeof sender!=='string'||!/^\d{4,20}$/.test(sender))throw Error('invalid_sms');return send('sms/send',{receptor,message,sender});},
 async lookup({receptor,template,token}){if(!phone(receptor)||typeof template!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(template)||typeof token!=='string'||!/^\d{6}$/.test(token))throw Error('invalid_lookup');return send('verify/lookup',{receptor,template,token});}
 };
}
module.exports={nextpay,kavenegar};
