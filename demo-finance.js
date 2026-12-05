'use strict';
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
function summary(row){
  const total=Number(row.total_toman),paid=Number(row.paid_toman||0),deposit=Math.ceil(total*3/10);
  return {total,deposit,paid,remaining:total-paid,state:paid===0?'unpaid':paid===total?'settled':'deposit_paid'};
}
async function init(pool){
  await pool.query("CREATE TABLE IF NOT EXISTS demo_payments (booking_id UUID NOT NULL REFERENCES demo_bookings(id), stage TEXT NOT NULL CHECK(stage IN ('deposit','balance')), amount_toman BIGINT NOT NULL CHECK(amount_toman>0), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(booking_id,stage))");
}
const select="SELECT b.id,b.created_at,b.total_toman,b.status,b.trip,COALESCE((SELECT SUM(p.amount_toman) FROM demo_payments p WHERE p.booking_id=b.id),0) AS paid_toman FROM demo_bookings b";
async function get(pool,id){const r=await pool.query(select+" WHERE b.id=$1",[id]);return r.rows[0]||null;}
async function record(pool,id,stage){
  if(!validId(id)||!['deposit','balance'].includes(stage))return null;
  await pool.query("INSERT INTO demo_payments(booking_id,stage,amount_toman) SELECT b.id,$2,CASE WHEN $2='deposit' THEN (b.total_toman*3+9)/10 ELSE b.total_toman-(b.total_toman*3+9)/10 END FROM demo_bookings b WHERE b.id=$1 AND b.status='confirmed' AND ($2='deposit' OR (b.total_toman-(b.total_toman*3+9)/10>0 AND EXISTS(SELECT 1 FROM demo_payments p WHERE p.booking_id=b.id AND p.stage='deposit'))) ON CONFLICT(booking_id,stage) DO NOTHING",[id,stage]);
  const check=await pool.query("SELECT stage FROM demo_payments WHERE booking_id=$1 AND stage=$2",[id,stage]);
  if(!check.rowCount)return null;
  const row=await get(pool,id);return summary(row);
}
module.exports={validId,summary,init,get,record,select};
