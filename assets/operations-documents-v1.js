(function(root){
'use strict';
const dates=typeof module!=='undefined'&&module.exports?require('./inquiry-v2'):root.ParvanInquiry;
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const str=(s,max,required=false)=>typeof s==='string'&&s.trim().length<=max&&(!required||s.trim().length>0)?s.trim():null;
const money=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000000;
const day=s=>typeof s==='string'?dates.date(s):null;
const docTypes={contract:'پیش‌نویس قرارداد سفر',voucher:'پیش‌نویس واچر هتل',receipt:'رسید ثبت دستی دریافت وجه'};
const methods={cash:'نقدی',bank:'واریز بانکی',pos:'کارت‌خوان'};
const statuses={pending:'در انتظار وصول / پرداخت',cleared:'وصول / پرداخت تأییدشده',returned:'برگشتی',cancelled:'لغوشده'};
function document(b){
 if(!b||!uuid(b.id)||!Object.hasOwn(docTypes,b.type))return null;
 const person=str(b.person,200,true),reference=str(b.reference,150,true),issued=day(b.issued),details=str(b.details,3000,true),destination=str(b.destination,200),source=str(b.source,300),proof=str(b.proof,200),terms=str(b.terms,14000);
 if([person,reference,details,destination,source,proof,terms].some(x=>x===null)||!issued||issued>dates.today()||!money(b.amount))return null;
 const phone=b.phone??'';if(typeof phone!=='string'||(phone&&!/^09\d{9}$/.test(phone)))return null;const out={id:b.id,type:b.type,person,reference,issued,details,destination,source,amount:b.amount,proof,terms,phone};
 if(b.type==='receipt'){if(b.amount===0||!proof||!Object.hasOwn(methods,b.method)||b.confirmed!==true)return null;const paymentDate=day(b.paymentDate??issued);if(!paymentDate||paymentDate>issued)return null;return {...out,method:b.method,confirmed:true,paymentDate};}
 if(b.type==='voucher'){const arrival=day(b.arrival),departure=day(b.departure),guests=b.guests,hotel=str(b.hotel,150,true),rooms=str(b.rooms,200,true),meal=str(b.meal,100,true);if(!arrival||!departure||dates.dayNumber(departure)<=dates.dayNumber(arrival)||dates.dayNumber(departure)-dates.dayNumber(arrival)>30||!Number.isInteger(guests)||guests<1||guests>100||hotel===null||rooms===null||meal===null)return null;return {...out,arrival,departure,guests,hotel,rooms,meal};}
 return terms?out:null;
}
function instrument(b){
 if(!b||!uuid(b.id)||!['cheque','installment'].includes(b.kind)||!['receivable','payable'].includes(b.direction)||!money(b.amount)||b.amount===0||!Object.hasOwn(statuses,b.status))return null;
 const person=str(b.person,200,true),reference=str(b.reference,150,true),note=str(b.note,500),proof=str(b.proof,200),due=day(b.due),actual=b.actual===''?'':day(b.actual);
 if([person,reference,note,proof,actual].some(x=>x===null)||!due)return null;
 if(b.status==='cleared'&&(!actual||actual>dates.today()||!proof))return null;
 if(b.status!=='cleared'&&actual!=='')return null;
 return {id:b.id,kind:b.kind,direction:b.direction,amount:b.amount,status:b.status,person,reference,note,proof,due,actual};
}
function clean(b){if(b===undefined)return {documents:[],instruments:[]};if(!b||!Array.isArray(b.documents)||!Array.isArray(b.instruments)||b.documents.length>1000||b.instruments.length>2000)return null;const docs=b.documents.map(document),ins=b.instruments.map(instrument);if(docs.includes(null)||ins.includes(null)||new Set(docs.map(x=>x.id)).size!==docs.length||new Set(ins.map(x=>x.id)).size!==ins.length)return null;return {documents:docs,instruments:ins};}
function instrumentSummary(rows,today=dates.today()){const out={receivable:0,payable:0,overdueReceivable:0,overduePayable:0,clearedReceivable:0,clearedPayable:0};for(const r of rows){if(r.status==='pending'){out[r.direction]+=r.amount;if(r.due<today)out[r.direction==='receivable'?'overdueReceivable':'overduePayable']+=r.amount;}if(r.status==='cleared')out[r.direction==='receivable'?'clearedReceivable':'clearedPayable']+=r.amount;}return out;}
function csv(rows){const safe=v=>{let s=String(v??'');if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};return '\uFEFF'+rows.map(r=>r.map(safe).join(',')).join('\r\n');}
const api={docTypes,methods,statuses,document,instrument,clean,instrumentSummary,csv};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanDocuments=api;
})(typeof globalThis!=='undefined'?globalThis:this);