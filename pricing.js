'use strict';
const catalog = require('./demo-catalog.json');
const max = 1000000000;
const valid = n => Number.isSafeInteger(n) && n > 0 && n <= max;
function validateRow(r) {
  return r && catalog.hotels.some(h=>h.id===r.id) && valid(r.extra) && Array.isArray(r.rates) && r.rates.length===catalog.trains.length && r.rates.every(valid);
}
function quote(row,train,nights,count) {
  if(!validateRow(row)||!Number.isInteger(train)||train<0||train>=catalog.trains.length||![2,4].includes(nights)||!Number.isInteger(count)||count<1||count>11) return null;
  const unit=row.rates[train]+(nights-2)*row.extra, total=unit*count;
  if(total>10000000000)return null;
  const deposit=Math.ceil(total*3/10);
  return {unit,total,deposit,remainder:total-deposit};
}
async function init(pool) {
  await pool.query("CREATE TABLE IF NOT EXISTS demo_hotel_rates (id TEXT PRIMARY KEY, extra_toman BIGINT NOT NULL CHECK(extra_toman>0), rates JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  for(const h of catalog.hotels) await pool.query("INSERT INTO demo_hotel_rates(id,extra_toman,rates) VALUES($1,$2,$3::jsonb) ON CONFLICT(id) DO NOTHING",[h.id,h.extra,JSON.stringify(h.rates)]);
}
async function list(pool) {
  const r=await pool.query("SELECT id,extra_toman,rates,updated_at FROM demo_hotel_rates");
  return catalog.hotels.map(h=>{const x=r.rows.find(y=>y.id===h.id);return {...h,extra:Number(x.extra_toman),rates:x.rates,updatedAt:x.updated_at};});
}
module.exports={catalog,validateRow,quote,init,list};
