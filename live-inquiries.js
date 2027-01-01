'use strict';
const inbox=require('./passenger-inbox');
const crypto=require('node:crypto'),rules=require('./live-inquiry-rules'),quote=require('./assets/party-quote-v1');
const manifest=require('./inquiry-passengers'),club=require('./birthday-club');
const initPromises=new WeakMap();
function init(pool){
 if(!initPromises.has(pool)){
  const p=pool.query("CREATE TABLE IF NOT EXISTS travel_inquiries (id UUID PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, trip JSONB NOT NULL, status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','reviewed','closed')), revision INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), history JSONB NOT NULL DEFAULT '[]'::jsonb)").then(()=>pool.query("CREATE INDEX IF NOT EXISTS travel_inquiries_created_idx ON travel_inquiries(created_at DESC)")).catch(e=>{initPromises.delete(pool);throw e;});
  initPromises.set(pool,p);
 }
 return initPromises.get(pool);
}
const hash=token=>crypto.createHash('sha256').update(token).digest('hex');
const publicFields=r=>({reference:r.id,status:r.status,updatedAt:r.updated_at,...(r.trip?.promotion?{promotion:r.trip.promotion}:{})});
async function create(pool,token,trip,identity=null,cfg=null,user=null){
 await init(pool);if(identity)await manifest.init(pool);const clubCfg=identity?.birthdayOptIn?club.config():null;if(clubCfg)await club.init(pool);const c=await pool.connect();try{
 await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(168317301)');
 const existing=(await c.query('SELECT id,trip,status,updated_at FROM travel_inquiries WHERE token_hash=$1',[hash(token)])).rows[0];
 if(existing){if(user){
 const linked=await c.query('SELECT username FROM passenger_trips WHERE id=$1',[existing.id]);
 if(linked.rows[0]?.username!==user.username){await c.query('ROLLBACK');return {conflict:true};}
 }let same=rules.same(existing.trip,trip);if(identity){const prior=(await c.query('SELECT fingerprint FROM inquiry_passengers WHERE inquiry_id=$1',[existing.id])).rows[0];same=same&&prior?.fingerprint===manifest.fingerprint(cfg,identity);}await c.query('COMMIT');return same?{item:publicFields(existing),reused:true}:{conflict:true};}
 const counts=(await c.query("SELECT COUNT(*) AS all_count, COUNT(*) FILTER (WHERE created_at>now()-interval '24 hours') AS daily_count FROM travel_inquiries")).rows[0];
 if(Number(counts.daily_count)>=100||Number(counts.all_count)>=2000){await c.query('COMMIT');return {capacity:true};}
 const promotion=quote.promotion(trip);const stored=promotion.active?{...trip,promotion:{...promotion,basis:'booking-day-Asia/Tehran',version:1}}:trip;
 const r=(await c.query('INSERT INTO travel_inquiries(id,token_hash,trip) VALUES($1,$2,$3::jsonb) RETURNING id,status,updated_at,trip',[crypto.randomUUID(),hash(token),JSON.stringify(stored)])).rows[0];
 if(identity)await c.query('INSERT INTO inquiry_passengers(inquiry_id,payload,fingerprint) VALUES($1,$2::jsonb,$3)',[r.id,manifest.seal(cfg,r.id,identity),manifest.fingerprint(cfg,identity)]);
 if(user)await inbox.link(c,cfg,user,r.id,token);
 if(clubCfg)await club.enroll(c,clubCfg,identity);
 await c.query('COMMIT');return {item:publicFields(r),reused:false};
 }catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
async function track(pool,token){await init(pool);const r=(await pool.query('SELECT id,status,updated_at,trip,history FROM travel_inquiries WHERE token_hash=$1',[hash(token)])).rows[0];return r?{...publicFields(r),trip:r.trip,cancellationRequested:r.history.some(h=>h.kind==="cancel_request")}:null;}
async function list(pool){await init(pool);const r=await pool.query(`SELECT id,trip,status,revision,created_at,updated_at,history FROM travel_inquiries ORDER BY (status <> 'closed' AND history @> '[{"kind":"cancel_request"}]'::jsonb) DESC, updated_at DESC LIMIT 100`);const totals=(await pool.query('SELECT status,COUNT(*)::int AS count FROM travel_inquiries GROUP BY status')).rows;return {items:r.rows,totals};}
async function update(pool,b){await init(pool);const r=await pool.query("UPDATE travel_inquiries SET status=$2,revision=revision+1,updated_at=now(),history=history||jsonb_build_array(jsonb_build_object('from',status,'to',$2::text,'at',now())) WHERE id=$1 AND revision=$3 AND status=$4 RETURNING id,status,revision,updated_at",[b.id,b.to,b.revision,b.from]);return r.rows[0]||null;}
async function requestCancellation(pool,token){
 await init(pool);
 const result=await pool.query(`
   UPDATE travel_inquiries SET
     history=history || jsonb_build_array(jsonb_build_object('kind','cancel_request','at',now())),
     revision=revision+1, updated_at=now()
   WHERE token_hash=$1 AND status <> 'closed'
     AND NOT (history @> '[{"kind":"cancel_request"}]'::jsonb)
   RETURNING id`,[hash(token)]);
 if(result.rowCount)return 'requested';
 const existing=await track(pool,token);
 return !existing?'missing':existing.cancellationRequested?'requested':'closed';
}
module.exports={requestCancellation,init,create,track,list,update};
