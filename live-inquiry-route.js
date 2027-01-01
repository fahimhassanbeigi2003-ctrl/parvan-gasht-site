'use strict';
const inbox=require('./passenger-inbox');
const {allowedPost}=require('./admin-origin'),rules=require('./live-inquiry-rules'),store=require('./live-inquiries');
const payment=require('./pre-registration-payment'),quote=require('./assets/party-quote-v1');
const desk=require('./service-desk');
const manifest=require('./inquiry-passengers');
const enabled=()=>process.env.INQUIRY_MODE==='pilot';
const windows=new Map();
function limit(key,max,now=Date.now()){const current=windows.get(key);if(!current||now-current.start>=60000){windows.set(key,{start:now,count:1});return true;}if(current.count>=max)return false;current.count++;return true;}
async function body(req){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>24000)throw Error('body');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
async function handle(req,res,url,pool,send){
 const path=url.pathname;
 if(!['/api/inquiries/account','/api/inquiries/service','/api/inquiries/availability','/api/inquiries/create','/api/inquiries/cancel-request','/api/inquiries/track'].includes(path))return false;
 const reply=(status,data)=>{send(res,status,data);return true;};
 if(path.endsWith('/availability')){
  if(req.method!=='GET')return reply(405,{error:'method_not_allowed'});
  if(!enabled()||!pool)return reply(200,{enabled:false});
  try{await store.init(pool);await pool.query('SELECT 1');const cfg=manifest.config();if(cfg){await manifest.init(pool);await inbox.init(pool);}return reply(200,{enabled:!!cfg,identityRequired:true,saturday:quote.saturday(),promotionLabel:quote.CAMPAIGN,discountPerPerson:quote.DISCOUNT});}catch{return reply(200,{enabled:false});}
 }
 if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
 if(!allowedPost(req.headers))return reply(403,{error:'forbidden'});
 const creating=path.endsWith('/create')||path.endsWith('/service');
 if(!pool||(creating&&!enabled()))return reply(503,{error:'not_ready'});
 if(!limit(path,creating?20:60))return reply(429,{error:'rate_limit'});
 let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
 try{
 if(path.endsWith('/account')){
  const cfg=manifest.config();if(!cfg)return reply(503,{error:'not_ready'});
  await store.init(pool);
  const user=b?.ticket?inbox.verifyDownload(cfg,b):await inbox.authenticate(pool,b);
  if(!user)return reply(401,{error:'invalid_login'});
  if(b.ticket){
   await inbox.init(pool);const pdf=await inbox.ticket(pool,cfg,user,b.ticket);
   return pdf?reply(200,{pdf}):reply(404,{error:'not_found'});
  }
  return reply(200,{items:await inbox.list(pool,cfg,user)});
 }
 if(path.endsWith('/track')||path.endsWith('/cancel-request')){
  if(!b||Object.keys(b).length!==1||!rules.tokenValid(b.token))return reply(400,{error:'invalid_input'});
  if(path.endsWith('/cancel-request')){
   const outcome=await store.requestCancellation(pool,b.token);
   if(outcome==='missing')return reply(404,{error:'not_found'});
   if(outcome==='closed')return reply(409,{error:'closed'});
   return reply(200,{requested:true});
  }
  const item=await store.track(pool,b.token);if(item)return reply(200,{...item,payment:payment.details(item.status)});
  const service=await desk.track(pool,b.token);
  return service?reply(200,service):reply(404,{error:'not_found'});
 }
 const cfg=manifest.config();if(!cfg)return reply(503,{error:'not_ready'});
 if(path.endsWith('/service')){
  const data=desk.clean(b);
  if(!data)return reply(400,{error:'invalid_input'});
  const saved=await desk.create(pool,cfg,b.token,data);
  if(saved.capacity)return reply(429,{error:'pilot_capacity'});
  if(saved.conflict)return reply(409,{error:'conflict'});
  return reply(200,saved);
 }
 if(!b||typeof b!=='object'||Array.isArray(b))return reply(400,{error:'invalid_input'});const {identity,account,...request}=b;const trip=rules.clean(request);const validated=trip&&manifest.clean(identity,trip);if(!trip||!validated)return reply(400,{error:'invalid_input'});
 let user=null;
 if(account!==undefined){
  await store.init(pool);
  user=await inbox.authenticate(pool,account,account?.register===true);
  if(!user)return reply(400,{error:'account_access'});
 }
 const result=await store.create(pool,b.token,trip,validated,cfg,user);
 if(result.conflict)return reply(409,{error:'conflict'});
 if(result.capacity)return reply(429,{error:'pilot_capacity'});
 return reply(result.reused?200:201,result.item);
 }catch{return reply(503,{error:'not_ready'});}
}
module.exports={handle,enabled,limit};
