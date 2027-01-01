'use strict';
const inbox=require('./passenger-inbox');
const crypto=require('node:crypto'),accounts=require('./staff-accounts'),policy=require('./access-policy'),{allowedPost}=require('./admin-origin'),inquiries=require('./live-inquiries'),rules=require('./live-inquiry-rules'),finance=require('./demo-finance'),settings=require('./site-settings'),settingsRules=require('./site-settings-rules');
const costs=require('./inquiry-costs'),archive=require('./private-accounting-archive'),crm=require('./crm-counter'),office=require('./office-ledger'),paymentPilot=require('./nextpay-pilot');
const archiveReview=require('./private-archive-review'),officeLive=require('./office-live-ledger');
const history=require('./operational-history'),cleanup=require('./synthetic-cleanup');
const caseFinance=require('./case-finance');
const desk=require('./service-desk');
const manifest=require('./inquiry-passengers');
const club=require('./birthday-club');
const COOKIE='__Host-pgstaff';
const token=req=>(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
const digest=s=>crypto.createHash('sha256').update(s).digest();
let attempts=[];
async function body(req,limit=16000){const chunks=[];let n=0;for await(const x of req){n+=x.length;if(n>limit)throw Error('body');chunks.push(x);}return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');}
async function handle(req,res,url,pool,send){
 const path=url.pathname;if(!path.startsWith('/api/staff/'))return false;
 res.setHeader('Cache-Control','no-store');
 const reply=(status,data)=>{send(res,status,data);return true;};
 if(process.env.STAFF_MODE!=='enabled'||!pool)return reply(503,{error:'staff_disabled'});
 if(!['GET','POST'].includes(req.method))return reply(405,{error:'method_not_allowed'});
 if(req.method==='POST'&&!allowedPost(req.headers))return reply(403,{error:'origin_rejected'});
 let b={};if(req.method==='POST'&&!['/api/staff/publish-trip','/api/staff/accounting-archive','/api/staff/archive-review','/api/staff/operational-history'].includes(path)){try{b=await body(req);if(!b||typeof b!=='object'||Array.isArray(b))throw Error('invalid_input');}catch{return reply(400,{error:'invalid_input'});}}
 try{
  if(['/api/staff/bootstrap','/api/staff/login'].includes(path)&&req.method==='POST'){
   const now=Date.now();attempts=attempts.filter(x=>now-x<300000);if(attempts.length>=15)return reply(429,{error:'rate_limit'});attempts.push(now);
   if(path.endsWith('/bootstrap')){
    const secret=process.env.STAFF_BOOTSTRAP_SECRET;
    if(typeof secret!=='string'||secret.length<32)return reply(503,{error:'bootstrap_unavailable'});
    if(typeof b.secret!=='string'||!crypto.timingSafeEqual(digest(secret),digest(b.secret)))return reply(403,{error:'bootstrap_key_invalid'});
    if(!accounts.usernameValid(b.username)||!accounts.passwordValid(b.password))return reply(400,{error:'bootstrap_input_invalid'});
    const a=await accounts.bootstrap(pool,b.username,b.password);return a?reply(201,{created:true}):reply(409,{error:'bootstrap_already_initialized'});
   }
   const result=await accounts.login(pool,b.username,b.password);if(!result)return reply(401,{error:'invalid_credentials'});
   res.setHeader('Set-Cookie',COOKIE+'='+result.token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=3600');
   return reply(200,{account:result.account});
  }
  const actor=await accounts.session(pool,token(req));if(!actor)return reply(401,{error:'login_required'});
  const can=a=>policy.allowed(actor.role,a);
  if(path==='/api/staff/publish-trip'&&req.method==='POST'){
   if(!can('bookings.confirm'))return reply(403,{error:'forbidden'});
   const cfg=manifest.config();if(!cfg)return reply(503,{error:'not_ready'});
   try{b=await body(req,2810000);}catch{return reply(400,{error:'invalid_input'});}
   const ok=await inbox.publish(pool,cfg,actor,b);
   return ok?reply(200,{ok}):reply(409,{error:'invalid_or_changed'});
  }
  if(path==='/api/staff/birthday-club'){
   if(actor.role!=='owner')return reply(403,{error:'forbidden'});
   const cfg=club.config();if(!cfg)return reply(200,{active:false,smsEnabled:false,members:[],gifts:[]});
   if(req.method==='GET')return reply(200,await club.list(pool,cfg));
   const r=b.action==='register'?await club.register(pool,cfg,actor,b):b.action==='member'?await club.approve(pool,cfg,actor,b):b.action==='redeem'?await club.redeem(pool,cfg,actor,b):b.action==='honeymoon'?await club.honeymoon(pool,cfg,actor,b):null;
   return r?reply(200,r):reply(400,{error:'invalid_input'});
  }
  if(path==='/api/staff/operational-history'){
   if(!can('crm.read')&&!can('finance.read'))return reply(403,{error:'forbidden'});
   const cfg=history.config();if(!cfg)return reply(200,{active:false,locked:true});
   if(req.method==='GET')return reply(200,await history.read(pool,actor,cfg));
   if(actor.role!=='owner')return reply(403,{error:'forbidden'});
   try{b=await body(req,history.limit);}catch{return reply(400,{error:'invalid_input'});}
   const x=await history.promote(pool,actor,cfg,b);return reply(x.invalid?400:x.conflict?409:x.forbidden?403:200,x);
  }
  if(path==='/api/staff/synthetic-cleanup'){
   if(actor.role!=='owner')return reply(403,{error:'forbidden'});
   if(req.method==='GET')return reply(200,await cleanup.run(pool,actor));
   if(b.confirmed!==true||b.scope!=='synthetic-only')return reply(400,{error:'invalid_input'});
   return reply(200,await cleanup.run(pool,actor,true));
  }
  if(path==='/api/staff/service-requests'&&req.method==='GET'){
   if(!can('bookings.read'))return reply(403,{error:'forbidden'});
   const cfg=manifest.config();if(!cfg)return reply(503,{error:'not_ready'});
   const offset=Number(url.searchParams.get('offset'));
   if(!Number.isSafeInteger(offset)||offset<0)return reply(400,{error:'invalid_input'});
   return reply(200,{items:await desk.list(pool,cfg,offset)});
  }
  if(path==='/api/staff/inquiry-passengers'&&req.method==='GET'){
   if(!can('bookings.read'))return reply(403,{error:'forbidden'});
   const id=url.searchParams.get('id');if(!rules.idValid(id))return reply(400,{error:'invalid_input'});
   const cfg=manifest.config();if(!cfg)return reply(503,{error:'not_ready'});
   await inquiries.init(pool);const data=await manifest.read(pool,id,cfg);return data?reply(200,{item:data}):reply(404,{error:'not_found'});
  }
  if(path==='/api/staff/crm'){
   if(!can('crm.read')||(req.method==='POST'&&b.action==='create'&&!can('crm.write')))return reply(403,{error:'forbidden'});
   const cfg=crm.config();if(!cfg||cfg.mode!=='live'){if(req.method==='GET')return reply(200,{mode:'locked',items:[]});return reply(503,{error:'not_ready'});}
   res.setHeader('Cache-Control','no-store');
   if(req.method==='GET'){const id=url.searchParams.get('customer');const items=await crm.list(pool,actor,cfg,id);if(items&&can('finance.read'))await caseFinance.balances(pool,items);return items?reply(200,{mode:cfg.mode,items,registrationRequired:!!manifest.config()}):reply(400,{error:'invalid_input'});}
   if(b.action==='history_search'){const result=await crm.historySearch(pool,actor,cfg,b.query,b.cursor);if(result&&can('finance.read'))await caseFinance.balances(pool,result.items);return result?reply(200,{...result,mode:cfg.mode}):reply(400,{error:'invalid_input'});}
   if(b.action==='lookup'){const p=crm.phone(b.phone);if(!p||(cfg.mode==='test'&&!/^090000[0-9]{5}$/.test(p)))return reply(400,{error:'invalid_input'});return reply(200,{item:await crm.search(pool,actor,cfg,p)});}
   if(b.action!=='create'||!can('crm.write'))return reply(403,{error:'forbidden'});
   const r=await crm.create(pool,actor,cfg,b);
   if(r.duplicate)return reply(409,{error:'crm_duplicate'});
   if(r.conflict)return reply(409,{error:'changed'});
   if(r.invalid)return reply(400,{error:'invalid_input'});
   if(r.forbidden)return reply(403,{error:'forbidden'});
   return reply(r.reused?200:201,r);
  }
  if(path==='/api/staff/archive-review'){
   if(actor.role!=='owner')return reply(403,{error:'forbidden'});
   if(req.method==='GET'){const item=await archiveReview.get(pool,actor,url.searchParams.get('id'));return item?reply(200,item):reply(404,{error:'not_found'});}
   try{b=await body(req,archive.maxBytes+1024);}catch{return reply(400,{error:'invalid_input'});}
   const item=await archiveReview.save(pool,actor,b);return item?.conflict?reply(409,{error:'changed'}):item?reply(200,item):reply(400,{error:'invalid_input'});
  }
  if(path==='/api/staff/accounting-archive'){
   if(actor.role!=='owner')return reply(403,{error:'forbidden'});
   if(req.method==='GET'){const id=url.searchParams.get('id');if(id){const item=await archive.get(pool,actor,id);return item?reply(200,{item}):reply(404,{error:'not_found'});}return reply(200,{items:await archive.list(pool,actor)});}
   try{b=await body(req,archive.maxBytes+1024);}catch{return reply(400,{error:'invalid_input'});}
   const item=await archive.save(pool,actor,b);return item?reply(200,{item}):reply(400,{error:'invalid_input'});
  }
  if(path==='/api/staff/logout'&&req.method==='POST'){await accounts.logout(pool,token(req));res.setHeader('Set-Cookie',COOKIE+'=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0');return reply(200,{ok:true});}
  if(path==='/api/staff/payment-pilot'){
   if(actor.role!=='owner')return reply(403,{error:'forbidden'});
   if(req.method==='GET')return reply(200,await paymentPilot.status(pool,actor));
   const result=await paymentPilot.create(pool,actor,b);
   return reply(result.error?({pilot_disabled:503,invalid_input:400,forbidden:403,pilot_limit:409,changed:409,provider_review_required:502}[result.error]||400):200,result);
  }
  if(path==='/api/staff/launch-readiness'&&req.method==='GET'){
   if(actor.role!=='owner')return reply(403,{error:'forbidden'});
   const database=(await pool.query('SELECT 1 AS ok')).rows[0]?.ok===1;
   return reply(200,{database,staffSession:true,bootstrapClosed:!process.env.STAFF_BOOTSTRAP_SECRET,crmMode:crm.config()?.mode??'unavailable',nextpayKeyConfigured:/^[a-f0-9-]{36}$/i.test(process.env.NEXTPAY_API_KEY??''),officeLiveEnabled:!!officeLive.config(),passengerRegistrationEnabled:!!manifest.config(),paymentPilotEnabled:paymentPilot.config().enabled,paymentEnabled:false,reservationEnabled:false,credentialRotationVerified:false,restoreVerified:false,liveProviderVerified:false});
  }
  if(path==='/api/staff/me'&&req.method==='GET')return reply(200,{account:actor,grants:policy.grants[actor.role]});
  if(path==='/api/staff/accounts'){
   if(!can('accounts.manage'))return reply(403,{error:'forbidden'});
   if(req.method==='GET'){const r=await pool.query("SELECT id,username,role,active FROM staff_accounts ORDER BY created_at");return reply(200,{items:r.rows});}
   const item=b.action==='create'?await accounts.create(pool,actor,b):b.action==='active'?await accounts.setActive(pool,actor,b.id,b.active):null;return item?reply(200,{item}):reply(400,{error:'invalid_input'});
  }
  if(path==='/api/staff/dashboard'&&req.method==='GET'){
   const result={account:actor,grants:policy.grants[actor.role],realSalesEnabled:false};
   if(can('reports.acquisition')){await inquiries.init(pool);result.acquisition=(await pool.query("SELECT COALESCE(trip->>'hotel','نامشخص') AS hotel,COALESCE(trip->>'channel','unknown') AS channel,status,COUNT(*)::int AS count FROM travel_inquiries GROUP BY 1,2,3")).rows;}
   if(can('bookings.read')){
    result.inquiries=(await inquiries.list(pool)).items;
    if(can('bookings.confirm')&&manifest.config()&&result.inquiries.length){
     await inbox.init(pool);
     const linked=await pool.query('SELECT id,amount,(ticket IS NOT NULL) AS issued FROM passenger_trips WHERE id=ANY($1::uuid[])',[result.inquiries.map(x=>x.id)]);
     for(const item of result.inquiries)item.inbox=linked.rows.find(x=>x.id===item.id);
    }
   }

   return reply(200,result);
  }
  if(path==='/api/staff/office-ledger'){
   if(!can('finance.read')||(req.method==='POST'&&!can('finance.record')))return reply(403,{error:'forbidden'});
   if(process.env.OFFICE_LIVE_MODE==='enabled'){
    const cfg=officeLive.config();if(!cfg)return reply(503,{error:'not_ready'});
    if(req.method==='GET')return reply(200,await officeLive.list(pool,actor,cfg));
    if(!can('finance.record'))return reply(403,{error:'forbidden'});
    const result=await officeLive.write(pool,actor,cfg,b);if(result.invalid)return reply(400,{error:'invalid_input'});if(result.conflict)return reply(409,{error:'changed'});if(result.forbidden)return reply(403,{error:'forbidden'});return reply(result.reused?200:201,result);
   }
   if(req.method==='GET')return reply(200,{mode:'locked',items:[],editable:false});return reply(503,{error:'not_ready'});
  }
  if(path==='/api/staff/costs'){
   if(!can('finance.read'))return reply(403,{error:'forbidden'});
   if(req.method==='GET'){const id=url.searchParams.get('history');if(id){const items=url.searchParams.get('source')==='crm'&&crm.config()?.mode==='live'?await caseFinance.history(pool,id):await costs.history(pool,id);return items?reply(200,{items}):reply(400,{error:'invalid_input'});}return reply(200,{items:await costs.list(pool),report:await costs.report(pool),editable:can('finance.record')});}
   if(!can('finance.record'))return reply(403,{error:'forbidden'});
   if(b.source==='crm'&&crm.config()?.mode!=='live')return reply(503,{error:'not_ready'});
   const item=await (b.source==='crm'?caseFinance:costs).save(pool,b.id,b.revision,b.data,actor.id);return item?reply(200,{item}):reply(409,{error:'invalid_or_changed'});
  }
  if(path==='/api/staff/review'&&req.method==='POST'){
   if(!can('bookings.review'))return reply(403,{error:'forbidden'});
   if(!rules.idValid(b.id)||!Number.isSafeInteger(b.revision)||b.revision<1||!rules.transition(b.from,b.to))return reply(400,{error:'invalid_input'});
   const item=b.service===true?await desk.review(pool,b,actor.id):await inquiries.update(pool,b);return item?reply(200,{item}):reply(409,{error:'changed'});
  }
  if(path==='/api/staff/site-settings'){
   if(!can('content.manage'))return reply(403,{error:'forbidden'});
   if(req.method==='GET')return reply(200,await settings.read(pool));
   if(!finance.validId(b.version))return reply(400,{error:'invalid_input'});
   let result;if(b.action==='save'&&settingsRules.clean(b.value))result=await settings.save(pool,b.value,b.version);
   else if(b.action==='publish'&&b.confirmed===true&&can('content.publish'))result=await settings.publish(pool,b.version);
   else return reply(400,{error:'invalid_input'});
   return result?reply(200,result):reply(409,{error:'changed'});
  }
  return reply(404,{error:'not_found'});
 }catch{return reply(503,{error:'not_ready'});}
}
module.exports={handle};
