'use strict';
const archive=require('./private-accounting-archive');
const idValid=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
async function init(pool){await pool.query("CREATE TABLE IF NOT EXISTS private_archive_reviews (archive_id TEXT PRIMARY KEY REFERENCES private_accounting_archives(id), revision INTEGER NOT NULL CHECK(revision>0), payload JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");}
async function get(pool,actor,id){if(actor?.role!=='owner'||!idValid(id))return null;await init(pool);const r=(await pool.query("SELECT a.id,r.revision,r.payload FROM private_accounting_archives a LEFT JOIN private_archive_reviews r ON a.id=r.archive_id WHERE a.id=$1 AND a.owner_id=$2",[id,actor.id])).rows[0];return r?{revision:r.revision??0,payload:r.payload??null}:null;}
async function save(pool,actor,b){
 if(actor?.role!=='owner'||!b||!idValid(b.archiveId)||!Number.isSafeInteger(b.revision)||b.revision<0||b.revision>=2147483647)return null;
 const payload=archive.clean(b.payload);if(!payload)return null;
 await init(pool);const c=await pool.connect();try{
 await c.query('BEGIN');
 const own=(await c.query('SELECT id FROM private_accounting_archives WHERE id=$1 AND owner_id=$2 FOR UPDATE',[b.archiveId,actor.id])).rows[0];if(!own){await c.query('ROLLBACK');return null;}
 const old=(await c.query('SELECT revision FROM private_archive_reviews WHERE archive_id=$1',[b.archiveId])).rows[0];if((old?.revision??0)!==b.revision){await c.query('ROLLBACK');return {conflict:true};}
 const revision=b.revision+1;
 await c.query('INSERT INTO private_archive_reviews(archive_id,revision,payload) VALUES($1,$2,$3::jsonb) ON CONFLICT(archive_id) DO UPDATE SET revision=EXCLUDED.revision,payload=EXCLUDED.payload,updated_at=now()',[b.archiveId,revision,JSON.stringify(payload)]);
 await c.query('COMMIT');return {revision};
 }catch(e){try{await c.query('ROLLBACK')}catch{}throw e;}finally{c.release();}
}
module.exports={get,save,idValid};