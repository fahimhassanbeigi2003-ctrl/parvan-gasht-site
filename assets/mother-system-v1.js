(function(root){
'use strict';
const dates=typeof module!=='undefined'&&module.exports?require('./inquiry-v2'):root.ParvanInquiry;
const phone=s=>{const x=String(s??'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[\s()-]/g,'').replace(/^(?:\+98|0098)/,'0');return /^09\d{9}$/.test(x)?x:null;};
const month=x=>typeof x==='string'&&/^1[34]\d{2}\/(?:0[1-9]|1[0-2])$/.test(x)?x:null;
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
function expense(b){if(!b||!uuid(b.id)||!month(b.fundingMonth)||typeof b.paidDate!=='string'||typeof b.description!=='string'||!b.description.trim()||b.description.length>300||typeof b.proof!=='string'||!b.proof.trim()||b.proof.length>150||!Number.isSafeInteger(b.amount)||b.amount<1||b.amount>10000000000)return null;const paidDate=dates.date(b.paidDate);if(!paidDate||paidDate>dates.today()||b.fundingMonth>paidDate.slice(0,7))return null;return {id:b.id,fundingMonth:b.fundingMonth,paidDate,description:b.description.trim(),proof:b.proof.trim(),amount:b.amount};}
function clean(b,profiles){if(b===undefined)return {contacts:{},expenses:[]};if(!b||!b.contacts||typeof b.contacts!=='object'||Array.isArray(b.contacts)||!Array.isArray(b.expenses)||b.expenses.length>2000)return null;const allowed=new Set(profiles.map(p=>JSON.stringify(['customers',p.sheet,p.row]))),contacts={};for(const [k,v] of Object.entries(b.contacts)){if(!allowed.has(k)||!phone(v))return null;contacts[k]=phone(v);}const expenses=b.expenses.map(expense);if(expenses.includes(null)||new Set(expenses.map(x=>x.id)).size!==expenses.length)return null;return {contacts,expenses};}
function find(profiles,contacts,q){const p=phone(q);return p?profiles.filter(x=>contacts[JSON.stringify(['customers',x.sheet,x.row])]===p):[];}
function funding(rows,expenses,mode='periods'){
 const map=new Map(rows.map(r=>[r.key,{...r,lateExpense:0,managementResult:r.reviewedResult??null}]));
 for(const e of expenses){
  let key=mode==='years'?e.fundingMonth.slice(0,4):mode==='datedMonths'?e.paidDate.slice(0,7):mode==='weeks'?weekKey(e.paidDate):e.fundingMonth;
  if(mode==='periods'&&!map.has(key)){const combined=[...map.keys()].find(k=>k.includes('+')&&k.slice(0,4)===key.slice(0,4)&&k.slice(5).split('+').includes(key.slice(5)));if(combined)key=combined;}
  if(!map.has(key))map.set(key,{key,label:key,cases:null,people:null,sale:null,received:null,gross:null,office:null,lateExpense:0,managementResult:null,noHistoricalCoverage:true});
  const r=map.get(key);r.lateExpense+=e.amount;if(r.managementResult!==null&&['periods','years'].includes(mode))r.managementResult-=e.amount;
 }
 return [...map.values()].sort((a,b)=>a.key.localeCompare(b.key));
}
function weekKey(d){const n=dates.dayNumber(d);if(n===null)return '';const start=n-(new Date(n*86400000+43200000).getUTCDay()+1)%7;const fmt=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});const p=Object.fromEntries(fmt.formatToParts(new Date(start*86400000+43200000)).map(x=>[x.type,x.value]));return p.year+'/'+p.month+'/'+p.day;}
const api={phone,month,expense,clean,find,funding};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanMother=api;
})(typeof globalThis!=='undefined'?globalThis:this);