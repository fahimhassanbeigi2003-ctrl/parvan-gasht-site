(function(root){
'use strict';
const digits=s=>String(s??'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).trim();
function date(value){const s=digits(value);if(!s)return '';const m=s.match(/^(1[34]\d{2})[/-](\d{1,2})[/-](\d{1,2})$/);if(!m)return null;const y=Number(m[1]),mo=Number(m[2]),day=Number(m[3]);if(mo<1||mo>12||day<1||day>(mo<=6?31:30))return null;return y+'/'+String(mo).padStart(2,'0')+'/'+String(day).padStart(2,'0');}
function count(value,min=0,max=27){const s=digits(value);if(!/^\d{1,2}$/.test(s))return null;const n=Number(s);return n>=min&&n<=max?n:null;}
function party(value){const total=count(value.total,1),young=count(value.young),child=count(value.child),infant=count(value.infant);if([total,young,child,infant].includes(null)||young+child+infant>total)return null;return {total,young,child,infant,adult:total-young-child-infant,manual:total>=12};}
function ages(value){const s=digits(value);if(!s)return '';if(s.length>55||!/^[\d\s،,وماهسال]+$/.test(s))return null;const numbers=s.match(/\d+/g)||[];return numbers.length&&numbers.every(x=>Number(x)<=11&&x.length<=2)?s:null;}
function maskDate(value,append=true){const raw=digits(value).replace(/\D/g,'').slice(0,8);let s=raw.slice(0,4);if(raw.length>4||(append&&raw.length===4))s+='/'+raw.slice(4,6);if(raw.length>6||(append&&raw.length===6))s+='/'+raw.slice(6,8);return s.replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[+c]);}
function bindDate(el){
 if(!el||el.dataset.pvDateBound==='1')return;
 el.dataset.pvDateBound='1';el.inputMode='numeric';el.maxLength=10;el.dir='ltr';
 el.value=maskDate(el.value,false);
 el.addEventListener('input',e=>{
  if(e.isComposing)return;
  const before=el.value,pos=el.selectionStart??before.length,append=!String(e.inputType||'').startsWith('delete');
  const n=digits(before.slice(0,pos)).replace(/\D/g,'').length;
  el.value=maskDate(before,append);
  let i=0,k=0;while(i<el.value.length&&k<n){if(/[۰-۹]/.test(el.value[i]))k++;i++;}
  if(append&&el.value[i]==='/')i++;
  try{el.setSelectionRange(i,i)}catch{}
 });
 el.addEventListener('compositionend',()=>{el.value=maskDate(el.value);});
}
function bindAllDates(){if(typeof document!=='undefined')for(const el of document.querySelectorAll('[data-jalali-date]'))bindDate(el);}
const api={date,count,party,ages,maskDate,bindDate,bindAllDates};if(typeof module!=='undefined'&&module.exports)module.exports=api;else {root.ParvanInquiry=api;bindAllDates();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindAllDates,{once:true});}
})(typeof globalThis!=='undefined'?globalThis:this);