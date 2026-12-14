(function(root){
'use strict';
const labels={adult:'بزرگسال (۱۲ سال به بالا)',young:'کودک ۲ تا ۴ سال',child:'کودک ۵ تا ۱۱ سال',infant:'نوزاد زیر ۲ سال (مهمان امام رضا؛ رایگان)',unclassified:'کودک ۲ تا ۱۱ سال (گروه سنی نیازمند تفکیک)'};
const CAMPAIGN='تخفیف شنبه‌های پروان گشت',DISCOUNT=184000;
function saturday(now=new Date()){return new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tehran',weekday:'short'}).format(now)==='Sat';}
function promotion(party,now=new Date()){const count=['adult','young','child','unclassified'].reduce((n,k)=>n+(party?.[k]??0),0);return {active:saturday(now),perPerson:DISCOUNT,eligibleCount:count,label:CAMPAIGN};}
const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000000;
function calculate(unit,party,policy={}){
 const keys=Object.keys(labels);
 if(!party||keys.some(k=>!Number.isInteger(party[k]??0)||(party[k]??0)<0||(party[k]??0)>27))return null;
 const n=keys.reduce((s,k)=>s+(party[k]??0),0);if(!n||n>27)return null;
 const adult=amount(unit)&&unit>0?unit:null;
 const units={adult,young:amount(policy.young)?policy.young:null,child:amount(policy.child)?policy.child:null,infant:0,unclassified:null};
 const lines=keys.filter(k=>(party[k]??0)>0).map(k=>({key:k,label:labels[k],count:party[k],unit:units[k],subtotal:units[k]===null?null:units[k]*party[k]}));
 const known=lines.filter(x=>x.subtotal!==null);
 const knownSubtotal=known.length?known.reduce((s,x)=>s+x.subtotal,0):null;
 const complete=(party.adult??0)>0&&lines.every(x=>x.subtotal!==null)&&n<12&&amount(knownSubtotal);
 const promo=policy.saturday===true?{active:true,perPerson:DISCOUNT,eligibleCount:keys.filter(k=>k!=='infant').reduce((s,k)=>s+(party[k]??0),0),label:CAMPAIGN}:null;
 const discount=promo?known.reduce((sum,l)=>sum+(l.key==='infant'?0:Math.min(DISCOUNT,l.unit)*l.count),0):0;
 const total=complete?knownSubtotal-discount:null,deposit=total===null?null:Math.ceil(total*3/10);
 return {lines,knownSubtotal:knownSubtotal===null?null:knownSubtotal-discount,total,deposit,remainder:total===null?null:total-deposit,manual:n>=12,...(promo?{promotion:promo,discount,unpricedEligible:lines.filter(l=>l.key!=='infant'&&l.unit===null).reduce((a,l)=>a+l.count,0)}:{})};
}
function fromSnapshot(snapshot,trip,policy={}){
 const h=snapshot?.published===true&&Array.isArray(snapshot.hotels)?snapshot.hotels.find(x=>x.name===trip.hotel):null;
 const i=['raja','ghadir','six','fadaak'].indexOf(trip.train);
 const unit=h&&i>=0&&Number.isInteger(trip.nights)&&trip.nights>=2&&trip.nights<=8&&amount(h.rates?.[i])&&amount(h.extra)?h.rates[i]+(trip.nights-2)*h.extra:null;
 return calculate(unit,trip,policy);
}
function format(n){return n===null||n===undefined?'نیازمند استعلام':Number(n).toLocaleString('fa-IR')+' تومان';}
function textLines(q){if(!q)return ['ترکیب مسافران نیازمند بررسی است.'];return [...q.lines.map(x=>x.label+' × '+x.count.toLocaleString('fa-IR')+': '+format(x.subtotal)),...(q.promotion?[q.promotion.label+' | هر مسافر دارای تعرفه: '+format(q.promotion.perPerson)+' | تخفیف محاسبه‌شده: '+format(q.discount)+(q.unpricedEligible?'؛ تخفیف گروه‌های فاقد نرخ پس از استعلام تعیین می‌شود.':'')]:[]),...(q.total===null?['جمع بخش‌های دارای نرخ: '+format(q.knownSubtotal)]:[]),'جمع کل برآورد: '+format(q.total),'بیعانه پیشنهادی ۳۰٪: '+format(q.deposit),'مانده پیشنهادی: '+format(q.remainder),'برآورد غیرقطعی؛ نرخ نوع اتاق، ظرفیت و مبلغ نهایی باید تأیید شوند.'];}
function draw(el,q){el.replaceChildren();if(!q){el.textContent='ابتدا ترکیب مسافران و هتل را انتخاب کنید.';return;}const heading=document.createElement('strong');heading.textContent='ریز برآورد هزینه سفر';el.append(heading);for(const l of q.lines){const row=document.createElement('p');row.textContent=l.label+' × '+l.count.toLocaleString('fa-IR')+' | هر نفر: '+format(l.unit)+' | جمع: '+format(l.subtotal);el.append(row);}if(q.promotion){const p=document.createElement('p');p.className='pg-saturday-quote';p.textContent=q.promotion.label+' | تخفیف محاسبه‌شده: '+format(q.discount)+(q.unpricedEligible?'؛ نرخ بعضی مسافران نیازمند استعلام است.':'');el.append(p);}for(const [label,value] of [...(q.total===null?[['جمع بخش‌های دارای نرخ (نه مبلغ نهایی)',q.knownSubtotal]]:[]),['جمع کل برآورد',q.total],['بیعانه پیشنهادی ۳۰٪',q.deposit],['مانده پیشنهادی',q.remainder]]){const row=document.createElement('p'),strong=document.createElement('strong');row.className='pv-quote-total';strong.textContent=label+': '+format(value);row.append(strong);el.append(row);}const note=document.createElement('small');note.textContent=q.manual?'گروه ۱۲ نفر و بیشتر نیازمند بررسی دستی است.':q.total===null?'تعرفه‌های نامشخص صفر در نظر گرفته نشده‌اند. تا تکمیل نرخ‌ها مبلغ قابل پرداخت اعلام نمی‌شود.':'این برآورد بر اساس نرخ پایه منتشرشده است، نه مبلغ قطعی؛ نوع اتاق، ظرفیت و شرایط باید تأیید شوند.';el.append(note);}
const api={calculate,fromSnapshot,textLines,draw,saturday,promotion,DISCOUNT,CAMPAIGN};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanQuote=api;
})(typeof globalThis!=='undefined'?globalThis:this);