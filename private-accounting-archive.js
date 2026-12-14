'use strict';
const crypto=require('node:crypto');
const maxBytes=2100000;
// Exact fingerprint of the known synthetic two-row demonstration archive only.
const retiredTestId='8e434032977158c3c925533128198336460341366333c5ca620d7051b49e01de';
function clean(b){
 if(!b||b.version!==1||typeof b.iv!=='string'||typeof b.ciphertext!=='string'||Object.keys(b).some(k=>!['version','iv','ciphertext'].includes(k)))return null;
 const valid=s=>/^[A-Za-z0-9+/]+={0,2}$/.test(s)&&s.length%4===0;
 if(b.iv.length!==16||!valid(b.iv)||b.ciphertext.length>maxBytes||!valid(b.ciphertext))return null;
 const iv=Buffer.from(b.iv,'base64'),ct=Buffer.from(b.ciphertext,'base64');
 if(iv.length!==12||ct.length<17||iv.toString('base64')!==b.iv||ct.toString('base64')!==b.ciphertext)return null;
 return {version:1,iv:b.iv,ciphertext:b.ciphertext};
}
async function init(pool){await pool.query("CREATE TABLE IF NOT EXISTS private_accounting_archives (id TEXT PRIMARY KEY, payload JSONB NOT NULL, owner_id UUID NOT NULL REFERENCES staff_accounts(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now())");}
async function save(pool,actor,b){const v=clean(b);if(actor.role!=='owner'||!v)return null;await init(pool);const id=crypto.createHash('sha256').update(v.iv+':'+v.ciphertext).digest('hex');if(id===retiredTestId)return null;const r=await pool.query("INSERT INTO private_accounting_archives(id,payload,owner_id) VALUES($1,$2::jsonb,$3) ON CONFLICT(id) DO NOTHING RETURNING id",[id,JSON.stringify(v),actor.id]);return {id,created:r.rowCount===1};}
async function list(pool,actor){if(actor.role!=='owner')return null;await init(pool);return (await pool.query("SELECT id,created_at FROM private_accounting_archives WHERE owner_id=$1 AND id<>$2 ORDER BY created_at DESC LIMIT 50",[actor.id,retiredTestId])).rows;}
async function get(pool,actor,id){if(actor.role!=='owner'||id===retiredTestId||typeof id!=='string'||! /^[a-f0-9]{64}$/.test(id))return null;await init(pool);return (await pool.query("SELECT payload FROM private_accounting_archives WHERE id=$1 AND owner_id=$2",[id,actor.id])).rows[0]?.payload??null;}
module.exports={clean,save,list,get,maxBytes};
