'use strict';
const crypto=require('node:crypto'),crm=require('./crm-counter'),cal=require('./passenger-rules');
const digits=s=>String(s??'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).trim();
const name=s=>typeof s==='string'&&s.trim().length>=2&&s.trim().length<=70&&/^[\p{L}\p{M}\s\u200c'-]+$/u.test(s.trim())?s.trim():null;
const place=s=>typeof s==='string'&&s.trim().length>=2&&s.trim().length<=80&&/^[\p{L}\p{M}\p{N}\s\u200c'-]+$/u.test(s.trim())?s.trim():null;
function config(env=process.env){const c=crm.config(env);return env.PASSENGER_REGISTRATION==='enabled'&&c?.mode==='live'?c:null;}
function clean(b,trip,today=cal.jalali(new Date())){
 if(!b||b.consent!==true||!trip?.date||!Array.isArray(b.people)||b.people.length!==trip.adult+trip.young+trip.child+trip.infant||b.people.length>11)return null;
 const phone=crm.phone(b.phone),city=place(b.city),station=place(b.station);if(!phone||!city||!station)return null;
 const departure=cal.parseDate(trip.date);if(!departure)return null;
 const counts={adult:0,young:0,child:0,infant:0},ids=new Set(),people=[];
 for(const raw of b.people){if(!raw)return null;const first=name(raw.first),last=name(raw.last),nationalId=digits(raw.nationalId),birth=cal.parseDate(raw.birth);if(!first||!last||!birth||cal.ageAt(birth,today)===null||!cal.validNationalId(nationalId)||ids.has(nationalId))return null;const age=cal.ageAt(birth,departure);if(age===null)return null;const group=age<2?'infant':age<5?'young':age<12?'child':'adult';counts[group]++;ids.add(nationalId);people.push({first,last,nationalId,birth:cal.str(birth)});}
 if(cal.ageAt(cal.parseDate(people[0].birth),today)<18||Object.keys(counts).some(k=>counts[k]!==trip[k]))return null;
 return {phone,city,station,people,consent:true,...(b.birthdayOptIn===true?{birthdayOptIn:true}:{})};
}
function cleanCounter(b,date,today=cal.jalali(new Date())){
 if(!b||!Array.isArray(b.people)||!b.people.length||b.people.length>11)return null;const departure=cal.parseDate(date);if(!departure||cal.str(departure)<cal.str(today))return null;
 const counts={adult:0,young:0,child:0,infant:0};for(const p of b.people){const birth=cal.parseDate(p?.birth);if(!birth)return null;const age=cal.ageAt(birth,departure);if(age===null)return null;counts[age<2?'infant':age<5?'young':age<12?'child':'adult']++;}
 return clean(b,{date:cal.str(departure),...counts},today);
}
function key(c,p){return crypto.createHmac('sha256',c.key).update('parvan-registration-v1:'+p).digest();}
function seal(c,id,data){const iv=crypto.randomBytes(12),x=crypto.createCipheriv('aes-256-gcm',key(c,'seal'),iv);x.setAAD(Buffer.from(id));const ct=Buffer.concat([x.update(JSON.stringify(data)),x.final()]);return JSON.stringify({iv:iv.toString('hex'),tag:x.getAuthTag().toString('hex'),ct:ct.toString('base64')});}
function open(c,id,data){const p=typeof data==='string'?JSON.parse(data):data,x=crypto.createDecipheriv('aes-256-gcm',key(c,'seal'),Buffer.from(p.iv,'hex'));x.setAAD(Buffer.from(id));x.setAuthTag(Buffer.from(p.tag,'hex'));return JSON.parse(Buffer.concat([x.update(Buffer.from(p.ct,'base64')),x.final()]).toString());}
function fingerprint(c,data){return crypto.createHmac('sha256',key(c,'compare')).update(JSON.stringify(data)).digest('hex');}
async function init(pool){await pool.query("CREATE TABLE IF NOT EXISTS inquiry_passengers (inquiry_id UUID PRIMARY KEY REFERENCES travel_inquiries(id), payload JSONB NOT NULL, fingerprint TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");}
async function read(pool,id,c){if(!c||!/^[-a-f0-9]{36}$/.test(id))return null;await init(pool);const r=(await pool.query('SELECT payload FROM inquiry_passengers WHERE inquiry_id=$1',[id])).rows[0];return r?open(c,id,r.payload):null;}
module.exports={config,clean,cleanCounter,seal,open,fingerprint,init,read};