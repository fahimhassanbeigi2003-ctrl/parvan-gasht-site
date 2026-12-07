'use strict';
const crypto=require('node:crypto'),{promisify}=require('node:util'),policy=require('./access-policy');
const scrypt=promisify(crypto.scrypt);
const usernameValid=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(x);
const passwordValid=x=>typeof x==='string'&&x.length>=16&&Buffer.byteLength(x,'utf8')<=256;
const tokenValid=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const tokenHash=x=>crypto.createHash('sha256').update(x).digest('hex');
async function makeHash(password,salt=crypto.randomBytes(16).toString('hex')){if(!passwordValid(password))throw Error('invalid_password');return {salt,hash:(await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString('hex')};}
async function matches(password,salt,hash){if(!passwordValid(password)||!/^[a-f0-9]{32}$/.test(salt)||!/^[a-f0-9]{128}$/.test(hash))return false;const result=await makeHash(password,salt);return crypto.timingSafeEqual(Buffer.from(result.hash,'hex'),Buffer.from(hash,'hex'));}
async function init(pool){
 await pool.query("CREATE TABLE IF NOT EXISTS staff_accounts (id UUID PRIMARY KEY, username TEXT UNIQUE NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','manager','sales','accountant','site_manager')), salt TEXT NOT NULL, password_hash TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
 await pool.query("CREATE TABLE IF NOT EXISTS staff_sessions (token_hash TEXT PRIMARY KEY, account_id UUID NOT NULL REFERENCES staff_accounts(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL)");
 await pool.query("CREATE TABLE IF NOT EXISTS staff_audit (id BIGSERIAL PRIMARY KEY, actor UUID NOT NULL REFERENCES staff_accounts(id), action TEXT NOT NULL, target UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
}
async function bootstrap(pool,username,password){
 if(!usernameValid(username)||!passwordValid(password))return null;
 await init(pool);const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(168317421)');const exists=(await c.query("SELECT 1 FROM staff_accounts LIMIT 1")).rows[0];if(exists){await c.query('ROLLBACK');return null;}const h=await makeHash(password),id=crypto.randomUUID();await c.query("INSERT INTO staff_accounts(id,username,role,salt,password_hash) VALUES($1,$2,'owner',$3,$4)",[id,username,h.salt,h.hash]);await c.query("INSERT INTO staff_audit(actor,action,target) VALUES($1,'bootstrap',$1)",[id]);await c.query('COMMIT');return {id,username,role:'owner'};}catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
async function login(pool,username,password){
 if(!usernameValid(username)||!passwordValid(password))return null;
 await init(pool);const a=(await pool.query("SELECT id,username,role,salt,password_hash,active FROM staff_accounts WHERE username=$1",[username])).rows[0];
 const ok=await matches(password,a?.salt??'0'.repeat(32),a?.password_hash??'0'.repeat(128));if(!a||!a.active||!ok)return null;
 const token=crypto.randomBytes(32).toString('hex');await pool.query("DELETE FROM staff_sessions WHERE expires_at<=now()");await pool.query("INSERT INTO staff_sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[tokenHash(token),a.id]);return {token,account:{id:a.id,username:a.username,role:a.role}};
}
async function session(pool,token){if(!tokenValid(token))return null;await init(pool);return (await pool.query("SELECT a.id,a.username,a.role FROM staff_sessions s JOIN staff_accounts a ON a.id=s.account_id WHERE s.token_hash=$1 AND s.expires_at>now() AND a.active=true",[tokenHash(token)])).rows[0]??null;}
async function logout(pool,token){if(tokenValid(token))await pool.query("DELETE FROM staff_sessions WHERE token_hash=$1",[tokenHash(token)]);}
async function create(pool,actor,b){
 if(!policy.allowed(actor?.role,'accounts.manage')||!usernameValid(b?.username)||!passwordValid(b?.password)||!['manager','sales','accountant','site_manager'].includes(b?.role))return null;
 const c=await pool.connect();try{await c.query('BEGIN');const h=await makeHash(b.password),id=crypto.randomUUID();const r=await c.query("INSERT INTO staff_accounts(id,username,role,salt,password_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT(username) DO NOTHING RETURNING id,username,role,active",[id,b.username,b.role,h.salt,h.hash]);if(!r.rowCount){await c.query('ROLLBACK');return null;}await c.query("INSERT INTO staff_audit(actor,action,target) VALUES($1,'account.create',$2)",[actor.id,id]);await c.query('COMMIT');return r.rows[0];}catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
async function setActive(pool,actor,id,active){
 if(!policy.allowed(actor?.role,'accounts.manage')||typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||typeof active!=='boolean'||id===actor.id)return null;
 const c=await pool.connect();try{await c.query('BEGIN');const r=await c.query("UPDATE staff_accounts SET active=$2 WHERE id=$1 AND role<>'owner' RETURNING id,username,role,active",[id,active]);if(!r.rowCount){await c.query('ROLLBACK');return null;}if(!active)await c.query("DELETE FROM staff_sessions WHERE account_id=$1",[id]);await c.query("INSERT INTO staff_audit(actor,action,target) VALUES($1,$2,$3)",[actor.id,active?'account.enable':'account.disable',id]);await c.query('COMMIT');return r.rows[0];}catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
module.exports={init,bootstrap,login,session,logout,create,setActive,makeHash,matches,usernameValid,passwordValid,tokenValid};
