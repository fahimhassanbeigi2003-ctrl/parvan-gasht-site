'use strict';
const auth=require('./staff-accounts'),crm=require('./crm-counter'),rules=require('./live-inquiry-rules');
const ready=new WeakMap();
function init(pool){
 if(!ready.has(pool))ready.set(pool,(async()=>{
  await pool.query('CREATE TABLE IF NOT EXISTS passenger_profiles (username TEXT PRIMARY KEY, salt TEXT NOT NULL, digest TEXT NOT NULL)');
  await pool.query('CREATE TABLE IF NOT EXISTS passenger_trips (id UUID PRIMARY KEY REFERENCES travel_inquiries(id), username TEXT NOT NULL REFERENCES passenger_profiles(username), secret JSONB NOT NULL, amount BIGINT, ticket JSONB, reviewer UUID)');
 })().catch(e=>{ready.delete(pool);throw e;}));
 return ready.get(pool);
}
async function authenticate(pool,b,register=false){
 if(!auth.usernameValid(b?.username)||!auth.passwordValid(b.password))return null;
 await init(pool);
 const {username,password}=b;
 const row=(await pool.query('SELECT salt,digest FROM passenger_profiles WHERE username=$1',[username])).rows[0];
 if(row)return await auth.matches(password,row.salt,row.digest)&&!register?{username}:null;
 const {salt,hash}=await auth.makeHash(password);
 return register?{username,salt,hash}:null;
}
async function link(c,cfg,user,id,token){
 if(user.hash)await c.query('INSERT INTO passenger_profiles(username,salt,digest) VALUES($1,$2,$3)',[user.username,user.salt,user.hash]);
 await c.query('INSERT INTO passenger_trips(id,username,secret) VALUES($1,$2,$3::jsonb)',[id,user.username,crm.seal(cfg,{id,token})]);
}
function verifyDownload(cfg,b){
 try{
  const grant=crm.open(cfg,JSON.parse(b.grant));
  if(grant.purpose==='passenger-ticket'&&grant.id===b.ticket&&grant.until>Date.now())return {username:grant.username};
 }catch{}
 return null;
}
async function list(pool,cfg,user){
 const {rows}=await pool.query('SELECT i.id,i.status,i.trip,i.updated_at,p.secret,p.amount,(p.ticket IS NOT NULL) AS issued FROM passenger_trips p JOIN travel_inquiries i ON i.id=p.id WHERE username=$1 ORDER BY i.updated_at DESC',[user.username]);
 return rows.map(x=>{
  const secret=crm.open(cfg,x.secret);
  if(secret.id!==x.id)throw Error('invalid binding');
  const grant=x.issued&&x.status==='reviewed'?crm.seal(cfg,{purpose:'passenger-ticket',id:x.id,username:user.username,until:Date.now()+900000}):null;
  return {grant,id:x.id,hotel:x.trip.hotel,date:x.trip.date,status:x.status,token:secret.token,amount:x.status==='reviewed'&&x.amount!==null?Number(x.amount):null,issued:x.status==='reviewed'&&x.issued};
 });
}
async function ticket(pool,cfg,user,id){
 if(!rules.idValid(id))return null;
 const x=(await pool.query("SELECT p.ticket FROM passenger_trips p JOIN travel_inquiries i ON i.id=p.id WHERE p.id=$1 AND username=$2 AND i.status='reviewed'",[id,user.username])).rows[0];
 if(!x?.ticket)return null;
 const data=crm.open(cfg,x.ticket);
 return data.id===id?data.pdf:null;
}
async function publish(pool,cfg,actor,b){
 if(!rules.idValid(b?.id)||!Number.isSafeInteger(b.revision)||!Number.isSafeInteger(b.amount)||b.amount<1||b.amount>1e12)return false;
 let file=null;
 if(b.pdf!==undefined){
  if(typeof b.pdf!=='string'||b.pdf.length>2800000)return false;
  const bytes=Buffer.from(b.pdf,'base64');
  if(bytes.toString('base64')!==b.pdf||bytes.length>2097152||!bytes.subarray(0,5).equals(Buffer.from('%PDF-'))||!bytes.subarray(-1024).includes('%%EOF'))return false;
  file=crm.seal(cfg,{id:b.id,pdf:b.pdf});
 }
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const q=await c.query(`UPDATE travel_inquiries SET revision=revision+1,updated_at=now(),
    history=history||jsonb_build_array(jsonb_build_object('kind',$3::text,'at',now()))
    WHERE id=$1 AND status='reviewed' AND revision=$2 AND NOT history @> '[{"kind":"cancel_request"}]'::jsonb RETURNING id`,[b.id,b.revision,file?'ticket':'approval']);
  if(!q.rows.length){await c.query('ROLLBACK');return false;}
  const result=await c.query('UPDATE passenger_trips SET amount=$2,ticket=$3::jsonb,reviewer=$4 WHERE id=$1 AND ticket IS NULL AND (($3::jsonb IS NULL AND amount IS NULL) OR ($3::jsonb IS NOT NULL AND amount=$2)) RETURNING id',[b.id,b.amount,file,actor.id]);
  if(!result.rows.length){await c.query('ROLLBACK');return false;}
  await c.query('COMMIT');return true;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
module.exports={verifyDownload,init,authenticate,link,list,ticket,publish};
