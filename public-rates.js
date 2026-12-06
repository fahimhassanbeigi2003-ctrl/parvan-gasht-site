'use strict';
const crypto=require('node:crypto');
const pricing=require('./pricing');
function clean(rows){
 if(!Array.isArray(rows)||rows.length!==pricing.catalog.hotels.length)return null;
 const result=[];
 for(const h of pricing.catalog.hotels){const r=rows.find(x=>x.id===h.id);if(!pricing.validateRow(r))return null;result.push({id:h.id,name:h.name,extra:r.extra,rates:r.rates.slice()});}
 return result;
}
function fingerprint(rows){return crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex');}
async function init(pool){await pool.query("CREATE TABLE IF NOT EXISTS public_rate_snapshot (id INTEGER PRIMARY KEY CHECK(id=1), hotels JSONB NOT NULL, version TEXT NOT NULL, published_at TIMESTAMPTZ NOT NULL DEFAULT now())");}
async function get(pool){await init(pool);const r=(await pool.query("SELECT hotels,version,published_at FROM public_rate_snapshot WHERE id=1")).rows[0];if(!r)return {published:false};const hotels=clean(r.hotels);if(!hotels||fingerprint(hotels)!==r.version)throw Error('invalid_snapshot');return {published:true,version:r.version,publishedAt:r.published_at,hotels};}
async function review(pool){await pricing.init(pool);const hotels=clean(await pricing.list(pool));if(!hotels)throw Error('invalid_draft');return {hotels,version:fingerprint(hotels),live:await get(pool)};}
async function publish(pool,expected){const draft=await review(pool);if(draft.version!==expected)return null;await pool.query("INSERT INTO public_rate_snapshot(id,hotels,version) VALUES(1,$1::jsonb,$2) ON CONFLICT(id) DO UPDATE SET hotels=EXCLUDED.hotels,version=EXCLUDED.version,published_at=now()",[JSON.stringify(draft.hotels),draft.version]);return get(pool);}
async function withdraw(pool){await init(pool);await pool.query("DELETE FROM public_rate_snapshot WHERE id=1");}
module.exports={clean,fingerprint,get,review,publish,withdraw};
