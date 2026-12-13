(function(root){
'use strict';
const digits=s=>String(s??'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).trim();
const persianFormat=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'Asia/Tehran',year:'numeric',month:'numeric',day:'numeric'});
const dayMs=86400000;
function parts(d){const p=Object.fromEntries(persianFormat.formatToParts(d).map(x=>[x.type,x.value]));return {y:Number(p.year),m:Number(p.month),d:Number(p.day)};}
const key=p=>p.y*10000+p.m*100+p.d;
const canonical=p=>p.y+'/'+String(p.m).padStart(2,'0')+'/'+String(p.d).padStart(2,'0');
function dayNumber(value){let s=digits(value);if(/^\d{8}$/.test(s))s=s.slice(0,4)+'/'+s.slice(4,6)+'/'+s.slice(6);const m=s.match(/^(1[34]\d{2})[/-](\d{1,2})[/-](\d{1,2})$/);if(!m)return null;const p={y:+m[1],m:+m[2],d:+m[3]};if(p.m<1||p.m>12||p.d<1||p.d>31)return null;const target=key(p);let lo=Math.floor(Date.UTC(p.y+621,2,1)/dayMs),hi=Math.floor(Date.UTC(p.y+622,3,1)/dayMs);while(lo<=hi){const mid=Math.floor((lo+hi)/2),k=key(parts(new Date(mid*dayMs+43200000)));if(k===target)return mid;if(k<target)lo=mid+1;else hi=mid-1;}return null;}
function date(value){const s=digits(value);if(!s)return '';const n=dayNumber(s);return n===null?null:canonical(parts(new Date(n*dayMs+43200000)));}
function daysInMonth(y,m){return m<=6?31:m<=11?30:dayNumber(y+'/12/30')===null?29:30;}
function today(){return canonical(parts(new Date()));}

function count(value,min=0,max=27){const s=digits(value);if(!/^\d{1,2}$/.test(s))return null;const n=Number(s);return n>=min&&n<=max?n:null;}
function party(value){const total=count(value.total,1),young=count(value.young),child=count(value.child),infant=count(value.infant);if([total,young,child,infant].includes(null)||young+child+infant>total)return null;return {total,young,child,infant,adult:total-young-child-infant,manual:total>=12};}
function ages(value){const s=digits(value);if(!s)return '';if(s.length>55||!/^[\d\s،,وماهسال]+$/.test(s))return null;const numbers=s.match(/\d+/g)||[];return numbers.length&&numbers.every(x=>Number(x)<=11&&x.length<=2)?s:null;}
function maskDate(value,append=true){const raw=digits(value).replace(/\D/g,'').slice(0,8);let s=raw.slice(0,4);if(raw.length>4||(append&&raw.length===4))s+='/'+raw.slice(4,6);if(raw.length>6||(append&&raw.length===6))s+='/'+raw.slice(6,8);return s.replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[+c]);}

function addPicker(el){
 if(typeof document==='undefined'||el.dataset.pgPicker!=='1'||!el.parentElement||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
 const button=document.createElement('button');button.type='button';button.className='pg-date-picker';button.textContent='انتخاب از تقویم شمسی';button.setAttribute('aria-haspopup','dialog');
 el.insertAdjacentElement('afterend',button);
 button.onclick=()=>{
  const dialog=document.createElement('dialog');dialog.className='pg-calendar';dialog.dir='rtl';dialog.setAttribute('aria-label','تقویم شمسی');
  const h=document.createElement('h3');h.textContent='انتخاب تاریخ شمسی';dialog.append(h);
  const fields=document.createElement('div');fields.className='pg-calendar-fields';dialog.append(fields);
  const selects=[];for(const label of ['سال','ماه','روز']){const l=document.createElement('label'),select=document.createElement('select');l.textContent=label;l.append(select);fields.append(l);selects.push(select);}
  const [ys,ms,ds]=selects,base=(date(el.value)||today()).split('/').map(Number),year=Number(today().slice(0,4));
  function options(s,values,selected,names){s.replaceChildren();for(const n of values){const o=document.createElement('option');o.value=String(n);o.textContent=names?names[n-1]:n.toLocaleString('fa-IR',{useGrouping:false});s.append(o);}s.value=String(selected);}
  const months=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  options(ys,Array.from({length:Math.min(1499,Math.max(year+5,base[0]))-Math.max(1300,Math.min(year-10,base[0]))+1},(_,i)=>Math.max(1300,Math.min(year-10,base[0]))+i),base[0]);options(ms,Array.from({length:12},(_,i)=>i+1),base[1],months);
  function refresh(d){const max=daysInMonth(+ys.value,+ms.value);options(ds,Array.from({length:max},(_,i)=>i+1),Math.min(d||1,max));}
  refresh(base[2]);ys.onchange=ms.onchange=()=>refresh(+ds.value);
  const actions=document.createElement('div');actions.className='pg-calendar-actions';for(const [title,fn] of [['ثبت تاریخ',()=>{el.value=canonical({y:+ys.value,m:+ms.value,d:+ds.value});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));dialog.close();}],['انصراف',()=>dialog.close()]]){const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=fn;actions.append(b);}dialog.append(actions);dialog.addEventListener('close',()=>{dialog.remove();button.focus();},{once:true});document.body.append(dialog);dialog.showModal();
 };
}

function bindDate(el){
 if(!el||el.dataset.pvDateBound==='1')return;
 el.dataset.pvDateBound='1';el.inputMode='numeric';el.maxLength=10;el.dir='ltr';
 el.value=maskDate(el.value,false);
 const check=()=>{if(typeof el.setCustomValidity==='function')el.setCustomValidity(el.value&&date(el.value)===null?'تاریخ شمسی معتبر را با ۸ رقم وارد کنید.':'');};
 el.addEventListener('blur',()=>{const v=date(el.value);if(v)el.value=maskDate(v,false);check();});
 el.addEventListener('input',e=>{
  if(e.isComposing)return;
  const before=el.value,pos=el.selectionStart??before.length,append=!String(e.inputType||'').startsWith('delete');
  const n=digits(before.slice(0,pos)).replace(/\D/g,'').length;
  const pasted=String(e.inputType||'')==='insertFromPaste'?date(before):null;
  el.value=maskDate(pasted||before,append);check();
  let i=0,k=0;while(i<el.value.length&&k<n){if(/[۰-۹]/.test(el.value[i]))k++;i++;}
  if(append&&el.value[i]==='/')i++;
  try{el.setSelectionRange(i,i)}catch{}
 });
 el.addEventListener('compositionend',()=>{el.value=maskDate(el.value);check();});
 addPicker(el);
}
function bindAllDates(){if(typeof document!=='undefined')for(const el of document.querySelectorAll('[data-jalali-date]'))bindDate(el);}
const api={date,dayNumber,daysInMonth,today,count,party,ages,maskDate,bindDate,bindAllDates};if(typeof module!=='undefined'&&module.exports)module.exports=api;else {root.ParvanInquiry=api;bindAllDates();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindAllDates,{once:true});}
})(typeof globalThis!=='undefined'?globalThis:this);