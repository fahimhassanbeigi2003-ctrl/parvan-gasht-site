(function(root){
'use strict';
const el=(tag,t)=>{const a=document.createElement(tag);if(t!==undefined)a.textContent=t;return a;};
const digits=s=>String(s??'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).trim();
function field(parent,key,label,opts={}){const l=el('label',label),a=el('input');a.dataset.key=key;a.type=opts.type||'text';a.autocomplete='off';a.required=true;a.maxLength=opts.max||70;if(opts.numeric)a.inputMode='numeric';if(opts.date){a.dataset.jalaliDate='';a.dataset.pgPicker='1';a.placeholder='سال / ماه / روز';a.maxLength=10;root.ParvanInquiry.bindDate(a);}l.append(a);parent.append(l);return a;}
function init(host){host.replaceChildren();const group=el('div');group.className='pg-identity-grid';const phone=field(group,'phone','شماره همراه سرگروه',{type:'tel',max:20}),city=field(group,'city','شهر محل سکونت'),station=field(group,'station','ایستگاه موردنظر برای سوار شدن',{max:80});station.placeholder='مثلاً قزوین، زنجان یا ابهر';host.append(group,el('p','ایستگاه پیشنهادی باید با توقف واقعی قطار توسط آژانس تطبیق داده شود. سرگروه باید ۱۸ سال یا بیشتر داشته باشد.' ));const list=el('div');host.append(list);let cards=[];
 function resize(n){if(!Number.isInteger(n)||n<1||n>11){list.hidden=true;return;}list.hidden=false;while(cards.length>n){cards.pop().remove();}while(cards.length<n){const index=cards.length,card=el('fieldset');card.className='pg-person-card';card.append(el('legend',index===0?'مسافر ۱ — سرگروه':'مسافر '+(index+1).toLocaleString('fa-IR')));const grid=el('div');grid.className='pg-identity-grid';field(grid,'first','نام مطابق مدرک');field(grid,'last','نام خانوادگی مطابق مدرک');field(grid,'nationalId','کد ملی ده‌رقمی',{numeric:true,max:10});field(grid,'birth','تاریخ تولد شمسی',{numeric:true,date:true});card.append(grid);cards.push(card);list.append(card);}}
 function read(n){resize(n);const fields=[phone,city,station,...cards.flatMap(c=>Array.from(c.querySelectorAll('input')))];for(const a of fields){if(!a.value.trim()||!a.checkValidity()){a.reportValidity();a.focus();return null;}}
 const p=digits(phone.value).replace(/[\s-]/g,'').replace(/^(?:\+98|0098)/,'0');if(!/^09\d{9}$/.test(p)){phone.focus();return null;}
 return {phone:p,city:city.value.trim(),station:station.value.trim(),people:cards.map(c=>Object.fromEntries(Array.from(c.querySelectorAll('input')).map(a=>[a.dataset.key,a.value.trim()]))),consent:true};}
 function clear(){for(const a of host.querySelectorAll('input'))a.value='';}
 return {resize,read,clear};
}
root.ParvanRegistration={init};
})(globalThis);