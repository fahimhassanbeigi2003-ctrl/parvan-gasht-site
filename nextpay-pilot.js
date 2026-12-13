'use strict';
// A single controlled merchant-owned payment check, not a reservation or sale.
const crypto=require('node:crypto'),{nextpay}=require('./provider-clients');
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
function config(env=process.env){return {enabled:env.NEXTPAY_PILOT==='enabled'&&uuid(env.NEXTPAY_API_KEY),key:env.NEXTPAY_API_KEY};}
function valid(b){return b&&uuid(b.requestId)&&Number.isSafeInteger(b.amount)&&b.amount>=1000&&b.amount<=10000&&b.confirmed===true;}
function callbackParams(url){for(const k of ['order_id','trans_id','amount'])if(url.searchParams.getAll(k).length!==1)return null;const orderId=url.searchParams.get('order_id'),transactionId=url.searchParams.get('trans_id'),amount=url.searchParams.get('amount');if(!uuid(orderId)||!uuid(transactionId)||!/^[0-9]{4,5}$/.test(amount)||Number(amount)<1000||Number(amount)>10000)return null;return {orderId,transactionId,amount:Number(amount)};}
async function init(pool){await pool.query("CREATE TABLE IF NOT EXISTS nextpay_pilot (id UUID PRIMARY KEY, actor UUID NOT NULL REFERENCES staff_accounts(id), amount INTEGER NOT NULL CHECK(amount BETWEEN 1000 AND 10000), transaction_id UUID UNIQUE, reference TEXT UNIQUE, state TEXT NOT NULL CHECK(state IN ('creating','pending','verified','needs_review')), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), verified_at TIMESTAMPTZ)");}
function view(row){return {id:row.id,amount:row.amount,state:row.state,reference:row.reference??null,created_at:row.created_at,verified_at:row.verified_at??null,...(row.state==='pending'&&uuid(row.transaction_id)?{redirect:'https://nextpay.org/nx/gateway/payment/'+row.transaction_id}:{})};}
async function status(pool,actor,cfg=config()){if(actor?.role!=='owner')return null;await init(pool);const rows=(await pool.query('SELECT id,amount,state,transaction_id,reference,created_at,verified_at FROM nextpay_pilot WHERE actor=$1 ORDER BY created_at DESC LIMIT 20',[actor.id])).rows;return {enabled:cfg.enabled,items:rows.map(view),mode:'merchant_pilot'};}
async function create(pool,actor,b,cfg=config(),provider=nextpay(cfg)){
 if(actor?.role!=='owner')return {error:'forbidden'};
 if(!cfg.enabled)return {error:'pilot_disabled'};
 if(!valid(b))return {error:'invalid_input'};
 await init(pool);const c=await pool.connect();let saved;
 try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(168317423)');
 const existing=(await c.query('SELECT * FROM nextpay_pilot WHERE id=$1',[b.requestId])).rows[0];
 if(existing){await c.query('ROLLBACK');return existing.actor===actor.id&&existing.amount===b.amount?{item:view(existing),reused:true}:{error:'changed'};}
 const count=(await c.query("SELECT COUNT(*)::int AS n FROM nextpay_pilot WHERE state IN ('creating','pending','needs_review') OR created_at>now()-interval '24 hours'")).rows[0].n;
 if(count!==0){await c.query('ROLLBACK');return {error:'pilot_limit'};}
 saved=(await c.query("INSERT INTO nextpay_pilot(id,actor,amount,state) VALUES($1,$2,$3,'creating') RETURNING *",[b.requestId,actor.id,b.amount])).rows[0];
 await c.query('COMMIT');
 }catch(e){try{await c.query('ROLLBACK');}catch{}throw e;}finally{c.release();}
 // Persist the order before requesting a provider token. Never retry a token call blindly.
 try{const r=await provider.create({orderId:saved.id,toman:saved.amount});
 if(!uuid(r.transactionId))throw Error('invalid_token');
 const row=(await pool.query("UPDATE nextpay_pilot SET transaction_id=$2,state='pending' WHERE id=$1 AND state='creating' RETURNING *",[saved.id,r.transactionId])).rows[0];if(!row)throw Error('changed');
 return {item:view(row),reused:false};
 }catch{await pool.query("UPDATE nextpay_pilot SET state='needs_review' WHERE id=$1 AND state='creating'",[saved.id]);return {error:'provider_review_required'};}
}
async function verify(pool,p,cfg=config(),provider=nextpay({...cfg,enabled:uuid(cfg.key)})){
 if(!p||!uuid(p.orderId)||!uuid(p.transactionId)||!Number.isSafeInteger(p.amount)||p.amount<1000||p.amount>10000||!uuid(cfg.key))return {error:'invalid_input'};
 await init(pool);const c=await pool.connect();try{await c.query('BEGIN');
 const r=(await c.query('SELECT * FROM nextpay_pilot WHERE id=$1 AND transaction_id=$2 FOR UPDATE',[p.orderId,p.transactionId])).rows[0];
 if(!r||r.amount!==p.amount){await c.query('ROLLBACK');return {error:'mismatch'};}
 if(r.state==='verified'){await c.query('COMMIT');return {verified:true,reference:r.reference,reused:true};}
 if(!['pending','needs_review'].includes(r.state)){await c.query('ROLLBACK');return {error:'not_ready'};}
 let v;try{v=await provider.verify({orderId:r.id,transactionId:r.transaction_id,toman:r.amount});}catch{await c.query("UPDATE nextpay_pilot SET state='needs_review' WHERE id=$1",[r.id]);await c.query('COMMIT');return {error:'provider_review_required'};}
 if(!v.verified){await c.query('COMMIT');return {error:'not_verified'};}
 if(v.orderId!==r.id||v.transactionId!==r.transaction_id||v.toman!==r.amount||typeof v.reference!=='string'||!/^\d{1,40}$/.test(v.reference))throw Error('verification_mismatch');
 await c.query("UPDATE nextpay_pilot SET state='verified',reference=$2,verified_at=now() WHERE id=$1",[r.id,v.reference]);await c.query("INSERT INTO staff_audit(actor,action,target) VALUES($1,'nextpay.pilot.verified',$2)",[r.actor,r.id]);await c.query('COMMIT');return {verified:true,reference:v.reference,reused:false};
 }catch(e){try{await c.query('ROLLBACK');}catch{}throw e;}finally{c.release();}
}
async function handle(req,res,url,pool,send){
 if(url.pathname!=='/api/payments/nextpay/callback')return false;
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 if(req.method!=='GET'){send(res,405,{error:'method_not_allowed'});return true;}
 const p=callbackParams(url);let result;
 try{result=pool&&p?await verify(pool,p):{error:'not_ready'};}catch{result={error:'provider_review_required'};}
 const ok=result.verified===true;const message=ok?'پرداخت آزمایشی مالک تأیید شد. این پرداخت به معنی رزرو تور یا فروش نیست.':'پرداخت هنوز در سامانه تأیید نشده است. دوباره پرداخت نکنید؛ مالک باید وضعیت را با نکست‌پی تطبیق دهد.';
 res.writeHead(ok?200:409,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"});res.end('<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>نتیجه پرداخت | پروان گشت کاسپین</title><body style="font:18px Tahoma,sans-serif;background:#f8f2e7;color:#142b41;padding:32px;line-height:2"><h1>پروان گشت کاسپین</h1><p>'+message+'</p>'+(ok?'<p>شماره پیگیری: '+result.reference+'</p>':'')+'<a href="/">بازگشت به سایت</a></body></html>');return true;
}
module.exports={config,valid,callbackParams,init,status,create,verify,handle};