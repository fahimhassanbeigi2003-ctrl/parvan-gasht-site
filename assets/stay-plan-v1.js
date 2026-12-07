(function(root){
'use strict';
const plans=Object.freeze({breakfast:'با صبحانه',fullboard:'فولبرد (صبحانه، ناهار، شام)',pending:'نیازمند تعیین'});
const channels=Object.freeze({unknown:'اعلام نشده',search:'جست‌وجوی اینترنتی',instagram:'اینستاگرام',referral:'معرفی دوستان و آشنایان',repeat:'مشتری قبلی',office:'مراجعه به دفتر',other:'سایر'});
const fmt=n=>Number(n).toLocaleString('fa-IR');
function rooms(value,minBeds=1){
 if(!Array.isArray(value)||!value.length||value.length>6||!Number.isInteger(minBeds)||minBeds<1||minBeds>27)return null;
 const result=[],seen=new Set();let capacity=0,count=0;
 for(const row of value){
  if(!row||Object.keys(row).some(k=>!['beds','quantity'].includes(k))||!Number.isInteger(row.beds)||row.beds<2||row.beds>7||!Number.isInteger(row.quantity)||row.quantity<1||row.quantity>11||seen.has(row.beds))return null;
  seen.add(row.beds);result.push({beds:row.beds,quantity:row.quantity});capacity+=row.beds*row.quantity;count+=row.quantity;
 }
 if(count>11||capacity<minBeds)return null;
 return {items:result.sort((a,b)=>a.beds-b.beds),capacity,count};
}
function meals(plan,nights){
 if(!Object.hasOwn(plans,plan)||!Number.isInteger(nights)||nights<2||nights>8)return null;
 if(plan==='pending')return {plan,breakfast:null,lunch:null,dinner:null};
 return {plan,breakfast:nights,lunch:plan==='fullboard'?nights:0,dinner:plan==='fullboard'?nights:0};
}
function roomLabel(value){return Array.isArray(value)&&value.length?value.map(x=>fmt(x.quantity)+' اتاق '+fmt(x.beds)+' تخته').join(' + '):'ثبت نشده';}
function mealLabel(plan,nights){const m=meals(plan,nights);return !m||m.breakfast===null?'نیازمند تعیین':plans[plan]+' | '+fmt(m.breakfast)+' وعده صبحانه، '+fmt(m.lunch)+' وعده ناهار، '+fmt(m.dinner)+' وعده شام (برای هر مهمان مشمول؛ نیازمند تأیید هتل)';}
const api=Object.freeze({plans,channels,rooms,meals,roomLabel,mealLabel});if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanStay=api;
})(typeof globalThis!=='undefined'?globalThis:this);
