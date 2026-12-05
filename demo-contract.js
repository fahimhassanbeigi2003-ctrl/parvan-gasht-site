'use strict';
const crypto=require('node:crypto');
const VERSION='demo-1';
const TERMS=[
'این سند صرفاً نمونه آزمایشی است و به معنای انعقاد قرارداد یا رزرو قطعی نیست.',
'هتل، قطار، تعداد مسافران و مبلغ نمونه از رزرو تأییدشده آزمایشی خوانده می‌شوند.',
'بیعانه پیشنهادی ۳۰ درصد مبلغ کل است؛ هیچ پرداخت واقعی در این سامانه آزمایشی انجام نمی‌شود.',
'شرایط لغو، استرداد، مهلت تسویه و تعهدات طرفین هنوز نهایی نشده‌اند و در این سند تعیین نمی‌شوند.'
];
function snapshot(row){return {version:VERSION,bookingId:row.id,trip:row.trip,total:Number(row.total_toman),terms:TERMS};}
function hash(value){return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');}
async function init(pool){await pool.query("CREATE TABLE IF NOT EXISTS demo_contract_acceptances (booking_id UUID NOT NULL REFERENCES demo_bookings(id), version TEXT NOT NULL, snapshot_hash TEXT NOT NULL, snapshot JSONB NOT NULL, accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(booking_id,version))");}
async function find(pool,id){const r=await pool.query('SELECT version,snapshot_hash,accepted_at FROM demo_contract_acceptances WHERE booking_id=$1 AND version=$2',[id,VERSION]);return r.rows[0]||null;}
async function accept(pool,row,expected){const value=snapshot(row),digest=hash(value);if(expected!==digest)return null;await pool.query("INSERT INTO demo_contract_acceptances(booking_id,version,snapshot_hash,snapshot) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(booking_id,version) DO NOTHING",[row.id,VERSION,digest,JSON.stringify(value)]);const saved=await find(pool,row.id);return saved?.snapshot_hash===digest?saved:null;}
module.exports={VERSION,TERMS,snapshot,hash,init,find,accept};
