'use strict';
const crypto=require('node:crypto');
const MAX=2*1024*1024;
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
function decode(value){
 if(typeof value!=='string'||value.length>Math.ceil(MAX/3)*4||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))return null;
 const data=Buffer.from(value,'base64');
 if(data.length<22||data.length>MAX||data.toString('base64')!==value||data.readUInt32LE(0)!==0x04034b50)return null;
 // Only store opaque bytes. Never extract or execute an uploaded archive.
 if(!data.includes(Buffer.from('[Content_Types].xml'))||!data.includes(Buffer.from('word/document.xml')))return null;
 return data;
}
const digest=data=>crypto.createHash('sha256').update(data).digest('hex');
async function init(pool){
 await pool.query("CREATE TABLE IF NOT EXISTS private_contract_sources (revision UUID PRIMARY KEY, source BYTEA NOT NULL, sha256 TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
 await pool.query("CREATE TABLE IF NOT EXISTS private_contract_current (id INTEGER PRIMARY KEY CHECK(id=1), revision UUID REFERENCES private_contract_sources(revision))");
 await pool.query("INSERT INTO private_contract_current(id,revision) VALUES(1,NULL) ON CONFLICT DO NOTHING");
}
async function current(pool){
 await init(pool);
 const r=(await pool.query("SELECT s.revision,s.sha256,s.created_at,octet_length(s.source) AS bytes FROM private_contract_current c JOIN private_contract_sources s ON s.revision=c.revision WHERE c.id=1")).rows[0];
 return r||null;
}
async function get(pool,revision){
 if(!uuid(revision))return null;
 await init(pool);
 const r=(await pool.query("SELECT s.revision,s.sha256,s.source FROM private_contract_current c JOIN private_contract_sources s ON s.revision=c.revision WHERE c.id=1 AND s.revision=$1",[revision])).rows[0];
 if(!r||digest(r.source)!==r.sha256)return null;
 return {revision:r.revision,sha256:r.sha256,data:r.source.toString('base64')};
}
async function save(pool,data,expected){
 if(!Buffer.isBuffer(data)||!decode(data.toString('base64'))||!(expected===null||uuid(expected)))return null;
 await init(pool);
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const old=(await c.query('SELECT revision FROM private_contract_current WHERE id=1 FOR UPDATE')).rows[0];
  if(!old||old.revision!==expected){await c.query('ROLLBACK');return null;}
  const hash=digest(data),revision=crypto.randomUUID();
  await c.query('INSERT INTO private_contract_sources(revision,source,sha256) VALUES($1,$2,$3)',[revision,data,hash]);
  await c.query('UPDATE private_contract_current SET revision=$1 WHERE id=1',[revision]);
  await c.query('COMMIT');
  return {revision,sha256:hash,bytes:data.length};
 }catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
module.exports={MAX,uuid,decode,digest,current,get,save};
