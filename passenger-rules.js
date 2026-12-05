'use strict';
const pricing=require('./pricing');
const format=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'Asia/Tehran',year:'numeric',month:'numeric',day:'numeric'});
const normalize=s=>String(s).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).trim();
function jalali(date){
  const p=Object.fromEntries(format.formatToParts(date).map(x=>[x.type,x.value]));
  return {y:Number(p.year),m:Number(p.month),d:Number(p.day)};
}
const number=d=>d.y*10000+d.m*100+d.d;
const str=d=>[d.y,String(d.m).padStart(2,'0'),String(d.d).padStart(2,'0')].join('/');
function parseDate(value){
  if(typeof value!=='string'||value.length>20)return null;
  const m=normalize(value).match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if(!m)return null;
  const d={y:+m[1],m:+m[2],d:+m[3]};
  if(d.y<1300||d.y>1600||d.m<1||d.m>12||d.d<1||d.d>31)return null;
  const target=number(d),day=86400000;
  let lo=Math.floor(Date.UTC(d.y+621,2,1)/day),hi=Math.floor(Date.UTC(d.y+622,3,1)/day);
  while(lo<=hi){const mid=Math.floor((lo+hi)/2),v=number(jalali(new Date(mid*day+43200000)));if(v===target)return d;if(v<target)lo=mid+1;else hi=mid-1;}
  return null;
}
function ageAt(birth,today){if(number(birth)>number(today))return null;const n=today.y-birth.y-(today.m*100+today.d<birth.m*100+birth.d?1:0);return n<=125?n:null;}
function ageGroup(age){return age<2?'infant':age<5?'child_train':age<12?'child_discount':'adult';}
function validNationalId(value){
  if(typeof value!=='string')return false;
  const s=normalize(value);if(!/^\d{10}$/.test(s)||/^(\d)\1{9}$/.test(s))return false;
  const r=[...s.slice(0,9)].reduce((a,c,i)=>a+Number(c)*(10-i),0)%11;
  return Number(s[9])===(r<2?r:11-r);
}
function preview(row,b,today=jalali(new Date())){
  if(!b||!pricing.validateRow(row)||!Number.isInteger(b.train)||b.train<0||b.train>=pricing.catalog.trains.length||![2,4].includes(b.nights)||!Array.isArray(b.passengers)||b.passengers.length<1||b.passengers.length>12||typeof b.fullCompartment!=='boolean')return null;
  const departure=parseDate(b.departure);if(!departure||number(departure)<number(today))return null;
  const reasons=new Set(),counts={infant:0,child_train:0,child_discount:0,adult:0};
  if(b.passengers.length>=12)reasons.add('group');
  if(b.fullCompartment)reasons.add('compartment');
  for(const p of b.passengers){
    if(!p||typeof p.single!=='boolean'||typeof p.veteran!=='boolean'||typeof p.foreign!=='boolean')return null;
    const bd=parseDate(p.birth);if(!bd)return null;
    const age=ageAt(bd,today);if(age===null)return null;
    const group=ageGroup(age);counts[group]++;
    if(group!=='adult')reasons.add(group);
    if(p.single)reasons.add('single');
    if(p.veteran)reasons.add('veteran');
    if(p.foreign)reasons.add('foreign');
  }
  if(reasons.size)return {demo:true,counts,needsReview:true,reasons:[...reasons],total:null,deposit:null,remainder:null};
  const q=pricing.quote(row,b.train,b.nights,b.passengers.length);
  return q?{demo:true,counts,needsReview:false,reasons:[],...q}:null;
}
module.exports={jalali,str,parseDate,ageAt,ageGroup,validNationalId,preview};
