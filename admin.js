'use strict';
const crypto=require('node:crypto');
const {allowedPost}=require('./admin-origin');
const pricing=require('./pricing');
const publicRates=require('./public-rates');
const partyQuote=require('./assets/party-quote-v1');
const banners=require('./site-banners');
const settings=require('./site-settings');
const catalogContent=require('./catalog-content');
const catalogRules=require('./catalog-content-rules');
const settingsRules=require('./site-settings-rules');
const gallery=require('./site-gallery');
const galleryRules=require('./gallery-rules');
const bannerRules=require('./banner-rules');
const finance=require('./demo-finance');
const contracts=require('./demo-contract');
const passengerRules=require('./passenger-rules');
const liveInquiries=require('./live-inquiries');
const liveRules=require('./live-inquiry-rules');
const liveRoute=require('./live-inquiry-route');
const travelSources=require('./travel-sources');
const privateContract=require('./private-contract-source');
const stayPlan=require('./assets/stay-plan-v1');
const travelSourceRules=require('./travel-source-rules');
const sessions=new Map();
let attempts=[];
const digest=s=>crypto.createHash('sha256').update(s).digest();
const cookieName='__Host-pgadmin';
const maxAmount=10000000000;
function authorized(req){
  const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  return !!token && (sessions.get(token)||0)>Date.now();
}
async function body(req,max=4096){
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>max)throw Error('body');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');
}
module.exports=async function admin(req,res,url,pool,send){
  const route=url.pathname;
  if(!route.startsWith('/api/admin/'))return false;
  const reply=(status,data)=>{send(res,status,data);return true;};
  if(!pool || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length<16)return reply(503,{error:'admin_not_configured'});
  if(req.method==='POST' && !allowedPost(req.headers))return reply(403,{error:'forbidden'});
  if(route==='/api/admin/login' && req.method==='POST'){
    const now=Date.now();attempts=attempts.filter(t=>now-t<300000);
    if(attempts.length>=12)return reply(429,{error:'too_many_attempts'});
    attempts.push(now);
    let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
    if(typeof b.password!=='string'||!crypto.timingSafeEqual(digest(b.password),digest(process.env.ADMIN_PASSWORD)))return reply(401,{error:'invalid_password'});
    for(const [k,v] of sessions){if(v<=now)sessions.delete(k);}
    if(sessions.size>=100)sessions.delete(sessions.keys().next().value);
    const token=crypto.randomBytes(32).toString('hex');sessions.set(token,now+3600000);
    res.setHeader('Set-Cookie',cookieName+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=3600');
    return reply(200,{ok:true});
  }
  if(!authorized(req))return reply(401,{error:'login_required'});
  if(route==='/api/admin/logout'&&req.method==='POST'){
    const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);sessions.delete(token);
    res.setHeader('Set-Cookie',cookieName+'=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0');return reply(200,{ok:true});
  }
  if(req.method==='POST'&&['/api/admin/demo','/api/admin/demo-from-quote','/api/admin/demo-payment','/api/admin/demo-contract','/api/admin/confirm'].includes(route))return reply(410,{error:'demo_retired'});
  try{
    if(route==='/api/admin/contract-source'){
      if(req.method==='GET'){
        const revision=url.searchParams.get('revision');
        if(revision!==null){const source=await privateContract.get(pool,revision);return source?reply(200,source):reply(404,{error:'not_found'});}
        return reply(200,{draft:await privateContract.current(pool),published:false});
      }
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req,Math.ceil(privateContract.MAX/3)*4+1024)}catch{return reply(400,{error:'invalid_input'});}
      if(!b||!(b.revision===null||privateContract.uuid(b.revision)))return reply(400,{error:'invalid_input'});
      const data=privateContract.decode(b.data);if(!data)return reply(400,{error:'invalid_docx'});
      const draft=await privateContract.save(pool,data,b.revision);return draft?reply(201,{draft,published:false}):reply(409,{error:'draft_changed'});
    }
    if(route==='/api/admin/travel-estimate'){
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req,2048)}catch{return reply(400,{error:'invalid_input'})}
      const source=await travelSources.read(pool);
      if(!source.draft)return reply(409,{error:'source_missing'});
      const result=travelSourceRules.estimate(source.draft,b);
      return result?reply(200,result):reply(400,{error:'invalid_input'});
    }
    if(route==='/api/admin/travel-sources'){
      if(req.method==='GET')return reply(200,await travelSources.read(pool));
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req,24000)}catch{return reply(400,{error:'invalid_input'})}
      if(!b||!(b.revision===null||liveRules.idValid(b.revision))||!travelSourceRules.clean(b.draft))return reply(400,{error:'invalid_input'});
      const result=await travelSources.save(pool,b.draft,b.revision);return result?reply(200,result):reply(409,{error:'draft_changed'});
    }
    if(route==='/api/admin/inquiry-analytics'&&req.method==='GET'){
      await liveInquiries.init(pool);
      const groups=await pool.query("SELECT COALESCE(trip->>'hotel','نامشخص') AS hotel,COALESCE(trip->>'channel','unknown') AS channel,status,COUNT(*)::int AS count FROM travel_inquiries GROUP BY 1,2,3");
      const daily=await pool.query("SELECT to_char(created_at AT TIME ZONE 'Asia/Tehran','YYYY-MM-DD') AS day,COUNT(*)::int AS count FROM travel_inquiries WHERE created_at>=now()-interval '30 days' GROUP BY 1 ORDER BY 1");
      return reply(200,{scope:'inquiries_only',groups:groups.rows,daily:daily.rows});
    }
    if(route==='/api/admin/live-inquiries'){
      if(req.method==='GET'){const list=await liveInquiries.list(pool);let snapshot=null;try{snapshot=await publicRates.get(pool)}catch{}return reply(200,{enabled:liveRoute.enabled(),...list,items:list.items.map(item=>({...item,estimate:partyQuote.fromSnapshot(snapshot,item.trip),rateVersion:snapshot?.version??null}))});}
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req,2048);}catch{return reply(400,{error:'invalid_input'});}
      if(!b||!liveRules.idValid(b.id)||!Number.isSafeInteger(b.revision)||b.revision<1||!liveRules.transition(b.from,b.to))return reply(400,{error:'invalid_input'});
      const item=await liveInquiries.update(pool,b);return item?reply(200,{item}):reply(409,{error:'changed'});
    }
    await pool.query("CREATE TABLE IF NOT EXISTS demo_bookings (id UUID PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), total_toman BIGINT NOT NULL CHECK(total_toman>0), status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review','confirmed')))");

    await pool.query("ALTER TABLE demo_bookings ADD COLUMN IF NOT EXISTS trip JSONB");

    await finance.init(pool);
    if(route==='/api/admin/gallery-image'&&req.method==='GET'){
      const slot=Number(url.searchParams.get('slot')),version=url.searchParams.get('v');
      if(!galleryRules.slot(slot)||!finance.validId(version))return reply(400,{error:'invalid_input'});
      const image=await gallery.image(pool,slot,false,version);if(!image)return reply(404,{error:'not_found'});gallery.serve(res,image);return true;
    }
    if(route==='/api/admin/gallery'){
      if(req.method==='GET')return reply(200,{items:await gallery.list(pool)});
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req,350000);}catch{return reply(400,{error:'invalid_input'});}
      if(!galleryRules.slot(b?.slot))return reply(400,{error:'invalid_input'});
      if(b.action==='upload'){
        const meta=galleryRules.metadata(b);
        if(!meta||typeof b.image!=='string'||b.image.length>333336||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.image))return reply(400,{error:'invalid_input'});
        const bytes=Buffer.from(b.image,'base64');if(bytes.toString('base64')!==b.image||!galleryRules.jpeg(bytes))return reply(400,{error:'invalid_image'});
        return reply(200,{items:await gallery.save(pool,meta,bytes)});
      }
      if(b.action==='publish'&&b.confirmed===true&&finance.validId(b.version)){const items=await gallery.publish(pool,b.slot,b.version);return items?reply(200,{items}):reply(409,{error:'draft_changed'});}
      if(b.action==='withdraw'&&b.confirmed===true)return reply(200,{items:await gallery.withdraw(pool,b.slot)});
      return reply(400,{error:'invalid_input'});
    }
    if(route==='/api/admin/catalog-content'){
      if(req.method==='GET'){
        const key=url.searchParams.get('key');if(!key)return reply(200,{items:Object.entries(catalogRules.defaults).map(([key,v])=>({key,name:v.name})),kinds:catalogRules.kinds,meals:catalogRules.meals});
        if(!Object.hasOwn(catalogRules.defaults,key))return reply(400,{error:'invalid_input'});return reply(200,await catalogContent.read(pool,key));
      }
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
      if(typeof b?.key!=='string'||!Object.hasOwn(catalogRules.defaults,b.key))return reply(400,{error:'invalid_input'});
      if(b.action==='withdraw'&&b.confirmed===true)return reply(200,await catalogContent.withdraw(pool,b.key));
      if(!finance.validId(b.version))return reply(400,{error:'invalid_input'});
      let result;
      if(b.action==='save'&&catalogRules.clean(b.key,b.value))result=await catalogContent.save(pool,b.key,b.value,b.version);
      else if(b.action==='publish'&&b.confirmed===true)result=await catalogContent.publish(pool,b.key,b.version);
      else return reply(400,{error:'invalid_input'});
      return result?reply(200,result):reply(409,{error:'draft_changed'});
    }
    if(route==='/api/admin/settings'){
      if(req.method==='GET')return reply(200,await settings.read(pool));
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req,12000);}catch{return reply(400,{error:'invalid_input'});}
      if(b?.action==='withdraw'&&b.confirmed===true)return reply(200,await settings.withdraw(pool));
      if(typeof b?.version!=='string'||!finance.validId(b.version))return reply(400,{error:'invalid_input'});
      let result;
      if(b.action==='save'&&settingsRules.clean(b.value))result=await settings.save(pool,b.value,b.version);
      else if(b.action==='publish'&&b.confirmed===true)result=await settings.publish(pool,b.version);
      else return reply(400,{error:'invalid_input'});
      return result?reply(200,result):reply(409,{error:'draft_changed'});
    }
    if(route==='/api/admin/banners'){
      if(req.method==='GET')return reply(200,await banners.read(pool));
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
      if(b?.action==='withdraw'&&b.confirmed===true)return reply(200,await banners.withdraw(pool));
      if(typeof b?.version!=='string'||!finance.validId(b.version))return reply(400,{error:'invalid_input'});
      let result;
      if(b.action==='save'&&bannerRules.clean(b.slides))result=await banners.save(pool,b.slides,b.version);
      else if(b.action==='publish'&&b.confirmed===true)result=await banners.publish(pool,b.version);
      else return reply(400,{error:'invalid_input'});
      return result?reply(200,result):reply(409,{error:'draft_changed'});
    }
    if(route==='/api/admin/customer-preview' && req.method==='GET'){
      const id=url.searchParams.get('id');if(!finance.validId(id))return reply(400,{error:'invalid_input'});
      const row=await finance.get(pool,id);if(!row)return reply(404,{error:'not_found'});
      const confirmed=row.status==='confirmed',trip=row.trip?{hotel:row.trip.hotel,train:row.trip.train,nights:row.trip.nights,count:row.trip.count,roomPlan:row.trip.roomPlan??null,mealPlan:row.trip.mealPlan??'pending'}:null;
      let acceptance=null;
      if(confirmed&&trip){await contracts.init(pool);const candidate=await contracts.find(pool,id);if(candidate?.snapshot_hash===contracts.hash(contracts.snapshot(row)))acceptance={version:candidate.version,accepted_at:candidate.accepted_at};}
      const f=finance.summary(row);
      const payments=confirmed?(await pool.query("SELECT stage,amount_toman,created_at FROM demo_payments WHERE booking_id=$1 ORDER BY created_at",[id])).rows:[];
      return reply(200,{demo:true,id:row.id,createdAt:row.created_at,confirmed,trip,finance:confirmed?f:null,estimate:confirmed?null:f.total,contractAvailable:confirmed&&!!trip,acceptance,payments,receiptAvailable:confirmed&&f.paid>0});
    }
    if(route==='/api/admin/demo-contract'){
      if(!['GET','POST'].includes(req.method))return reply(405,{error:'method_not_allowed'});
      let b={};if(req.method==='POST'){try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}}
      const id=req.method==='GET'?url.searchParams.get('id'):b?.id;
      if(!finance.validId(id))return reply(400,{error:'invalid_input'});
      const row=await finance.get(pool,id);
      if(!row||row.status!=='confirmed'||!row.trip)return reply(404,{error:'not_found'});
      await contracts.init(pool);
      const snapshot=contracts.snapshot(row),hash=contracts.hash(snapshot);
      if(req.method==='POST'){
        if(b.accepted!==true||b.version!==contracts.VERSION||b.hash!==hash)return reply(409,{error:'contract_changed'});
        const acceptance=await contracts.accept(pool,row,b.hash);
        return acceptance?reply(200,{demo:true,acceptance}):reply(409,{error:'contract_changed'});
      }
      const saved=await contracts.find(pool,id);
      return reply(200,{demo:true,snapshot,hash,createdAt:row.created_at,acceptance:saved?.snapshot_hash===hash?saved:null});
    }
    if(route==='/api/admin/demo-payment' && req.method==='POST'){
      let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
      if(!b||!finance.validId(b.id)||!['deposit','balance'].includes(b.stage))return reply(400,{error:'invalid_input'});
      const result=await finance.record(pool,b.id,b.stage);
      return result?reply(200,{demo:true,...result}):reply(409,{error:'invalid_payment_order'});
    }
    if(route==='/api/admin/demo-voucher' && req.method==='GET'){
      const id=url.searchParams.get('id');if(!finance.validId(id))return reply(400,{error:'invalid_input'});
      const row=await finance.get(pool,id);if(!row||row.status!=='confirmed')return reply(404,{error:'not_found'});
      const amounts=finance.summary(row);if(amounts.paid===0)return reply(409,{error:'no_demo_payment'});
      const r=await pool.query("SELECT stage,amount_toman,created_at FROM demo_payments WHERE booking_id=$1 ORDER BY created_at",[id]);
      return reply(200,{demo:true,id:row.id,createdAt:row.created_at,trip:row.trip,...amounts,payments:r.rows});
    }
    if(route==='/api/admin/passenger-preview'){
      if(req.method==='GET'){
        const t=passengerRules.jalali(new Date());
        return reply(200,{today:passengerRules.str(t),samples:[25,8,3,1].map(age=>passengerRules.str({y:t.y-age,m:1,d:1}))});
      }
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
      await pricing.init(pool);
      const row=(await pricing.list(pool)).find(h=>h.id===b.hotel);
      const result=passengerRules.preview(row,b);
      return result?reply(200,result):reply(400,{error:'invalid_input'});
    }
    if(route==='/api/admin/rate-publication'){
      if(req.method==='GET')return reply(200,await publicRates.review(pool));
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
      if(b?.action==='withdraw'&&b.confirmed===true){await publicRates.withdraw(pool);return reply(200,{published:false});}
      if(b?.action!=='publish'||b.confirmed!==true||typeof b.version!=='string'||!/^[a-f0-9]{64}$/.test(b.version))return reply(400,{error:'invalid_input'});
      const result=await publicRates.publish(pool,b.version);
      return result?reply(200,result):reply(409,{error:'draft_changed'});
    }
    if(route==='/api/admin/rates' || route==='/api/admin/quote' || route==='/api/admin/demo-from-quote'){
      await pricing.init(pool);
      if(route==='/api/admin/rates' && req.method==='GET') return reply(200,{trains:pricing.catalog.trains,hotels:await pricing.list(pool)});
      if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
      let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
      if(route==='/api/admin/rates'){
        if(!pricing.validateRow(b))return reply(400,{error:'invalid_input'});
        await pool.query("UPDATE demo_hotel_rates SET extra_toman=$2,rates=$3::jsonb,updated_at=now() WHERE id=$1",[b.id,b.extra,JSON.stringify(b.rates)]);
        return reply(200,{ok:true});
      }
      const row=(await pricing.list(pool)).find(h=>h.id===b.hotel);
      const q=pricing.quote(row,b.train,b.nights,b.count);
      if(!q)return reply(400,{error:'invalid_input'});
      const roomPlan=b.roomPlan==null?null:stayPlan.rooms(b.roomPlan,b.count),mealPlan=b.mealPlan??'pending';if((b.roomPlan!=null&&!roomPlan)||!stayPlan.meals(mealPlan,b.nights))return reply(400,{error:'invalid_input'});
      if(route==='/api/admin/quote')return reply(200,{...q,demo:true});
      const fromForm=b.source==='demo_form';
      if(fromForm && (typeof b.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(b.requestId)))return reply(400,{error:'invalid_input'});
      const id=fromForm?b.requestId:crypto.randomUUID();
      const trip={hotel:row.name,train:pricing.catalog.trains[b.train],nights:b.nights,count:b.count,unit:q.unit,originalTotal:q.total,source:fromForm?'demo_form':'admin',roomPlan:roomPlan?.items??null,mealPlan};
      const saved=await pool.query("INSERT INTO demo_bookings(id,total_toman,trip) VALUES($1,$2,$3::jsonb) ON CONFLICT(id) DO NOTHING RETURNING id",[id,q.total,JSON.stringify(trip)]);
      if(!saved.rowCount){
        const old=(await pool.query("SELECT trip FROM demo_bookings WHERE id=$1",[id])).rows[0]?.trip;
        if(!old||old.source!=='demo_form'||old.hotel!==trip.hotel||old.train!==trip.train||old.nights!==trip.nights||old.count!==trip.count||JSON.stringify(old.roomPlan??null)!==JSON.stringify(trip.roomPlan)||(old.mealPlan??'pending')!==trip.mealPlan)return reply(409,{error:'duplicate_request'});
        const total=old.originalTotal,deposit=Math.ceil(total*3/10);
        return reply(200,{id,unit:old.unit,total,deposit,remainder:total-deposit,demo:true});
      }
      return reply(201,{id,...q,demo:true});
    }
    if(route==='/api/admin/demo-report'&&req.method==='GET'){
      const r=await pool.query("WITH paid AS (SELECT booking_id,SUM(amount_toman) AS amount FROM demo_payments GROUP BY booking_id), b AS (SELECT d.status,d.total_toman,COALESCE(p.amount,0) AS paid FROM demo_bookings d LEFT JOIN paid p ON p.booking_id=d.id) SELECT COUNT(*) AS count,COUNT(*) FILTER(WHERE status='pending_review') AS pending,COUNT(*) FILTER(WHERE status='confirmed') AS confirmed,COUNT(*) FILTER(WHERE status='confirmed' AND paid=0) AS unpaid,COUNT(*) FILTER(WHERE status='confirmed' AND paid>0 AND paid<total_toman) AS deposit_paid,COUNT(*) FILTER(WHERE status='confirmed' AND paid=total_toman) AS settled,COALESCE(SUM(total_toman) FILTER(WHERE status='confirmed'),0) AS confirmed_total,COALESCE(SUM(paid) FILTER(WHERE status='confirmed'),0) AS paid_total,COALESCE(SUM(total_toman-paid) FILTER(WHERE status='confirmed'),0) AS outstanding FROM b");
      return reply(200,{demo:true,report:r.rows[0]});
    }
    if(route==='/api/admin/bookings'&&req.method==='GET'){
      const r=await pool.query(finance.select+' ORDER BY b.created_at DESC LIMIT 100');return reply(200,{demo:true,bookings:r.rows.map(x=>({...x,finance:finance.summary(x)}))});
    }
    if(route==='/api/admin/demo'&&req.method==='POST'){
      const id=crypto.randomUUID();await pool.query('INSERT INTO demo_bookings(id,total_toman) VALUES($1,$2)',[id,14800000]);return reply(201,{id,demo:true});
    }
    if(route==='/api/admin/confirm'&&req.method==='POST'){
      let b;try{b=await body(req);}catch{return reply(400,{error:'invalid_input'});}
      if(typeof b.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(b.id)||!Number.isSafeInteger(b.total)||b.total<1||b.total>maxAmount)return reply(400,{error:'invalid_input'});
      const r=await pool.query("UPDATE demo_bookings SET total_toman=$1,status='confirmed' WHERE id=$2 AND status='pending_review' RETURNING id",[b.total,b.id]);return reply(r.rowCount?200:409,{ok:!!r.rowCount});
    }
    return reply(404,{error:'not_found'});
  }catch{return reply(503,{error:'database_not_ready'});}
};