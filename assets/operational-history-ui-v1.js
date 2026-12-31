(function(root){
'use strict';
const M=root.ParvanMother,D=root.ParvanOpsUI;
const el=(tag,t)=>{const a=document.createElement(tag);if(t!==undefined)a.textContent=String(t);return a;},fmt=n=>Number(n).toLocaleString('fa-IR'),cash=n=>n==null?'ثبت نشده':fmt(n)+' تومان';
const btn=(t,fn)=>{const a=el('button',t);a.type='button';a.onclick=fn;return a;};
function table(host,rows,title){const w=el('div'),t=el('table');w.className='pg-history-table';const head=el('thead'),hr=el('tr');for(const v of rows[0])hr.append(el('th',v));head.append(hr);t.append(head);const body=el('tbody');let page=0;
 const prev=btn('قبلی',()=>{page--;draw();}),next=btn('بعدی',()=>{page++;draw();}),info=el('span');
 function draw(){
 body.replaceChildren();prev.disabled=!page;next.disabled=(page+1)*50>=rows.length-1;
 info.textContent=' صفحه '+fmt(page+1)+' | '+fmt(rows.length-1)+' ردیف ';
 for(const row of rows.slice(page*50+1,page*50+51)){const tr=el('tr');for(const v of row)tr.append(el('td',v??'—'));body.append(tr);}}draw();t.append(body);w.append(t);host.append(w,prev,info,next,btn('خروجی CSV',()=>D.exportCSV(rows,title)),btn('چاپ / PDF',()=>D.print(D.sheet(title,'گزارش خصوصی | منبع: اکسل منتقل‌شده',null,rows))));}
function customers(host,data,prefill){host.append(el('h3','سوابق عملیاتی مسافران'),el('p','شماره همراه کلید اصلی جست‌وجو است. در صورت نبود شماره، نام را جست‌وجو کنید و هویت را با مدارک تطبیق دهید.'));const q=el('input');q.type='search';q.placeholder='نام، شماره همراه، هتل، ماه یا تاریخ سفر';q.setAttribute('aria-label',q.placeholder);q.autocomplete='off';const out=el('div');const filter=el('select');
 filter.setAttribute('aria-label','وضعیت پرداخت تاریخی');
 const status=x=>!x.financialComplete?'نیازمند بررسی':x.balance<0?'اضافه پرداخت':x.balance===0?'تسویه':x.received===0?'پرداخت نشده':'پرداخت بخشی';
 for(const label of ['همه وضعیت‌ها','تسویه','پرداخت بخشی','پرداخت نشده','اضافه پرداخت','نیازمند بررسی'])filter.append(el('option',label));
 filter.hidden=!data.some(x=>Object.hasOwn(x,'sale'));
 host.append(q,filter,out);let page=0;
 function draw(){
 out.replaceChildren();
 const term=q.value.trim(),p=M.phone(term);
 const rows=(term?(p?data.filter(x=>x.phone===p):root.ParvanHistorical.search(data,term)):data).filter(x=>!filter.selectedIndex||status(x)===filter.value);
 if(term&&!p&&term.length<2)out.append(el('p','حداقل دو نویسه وارد کنید.'));
 if(!filter.hidden){
 const valid=rows.filter(x=>x.financialComplete);
 const sum=k=>cash(valid.reduce((a,x)=>a+x[k],0));
 out.append(el('p','ردیف‌های کامل تاریخی | دریافتی '+sum('received')+' | طلب '+cash(valid.reduce((a,x)=>a+Math.max(0,x.balance),0))+' | اضافه پرداخت '+cash(valid.reduce((a,x)=>a+Math.max(0,-x.balance),0))));
 out.append(el('p','مانده تاریخی ممکن است تغییر کرده باشد. برای تشخیص مسافران هم‌نام، مشخصات هر سفر را بررسی کنید.'));
 }
 out.append(el('p',fmt(rows.length)+' سابقه | صفحه '+fmt(page+1)));for(const x of rows.slice(page*25,page*25+25)){const a=el('details');a.append(el('summary',x.name+' | '+x.sheet+' | ردیف '+fmt(x.row)+(filter.hidden?'':' | '+status(x))),el('p','شماره همراه: '+(x.phone||'تطبیق نشده')),el('p','هتل: '+(x.hotel||'—')+' | تعداد: '+(x.people??'—')),el('p','رفت: '+(x.outbound??'—')+' | برگشت: '+(x.returnDate??'—')));if(Object.hasOwn(x,'sale'))a.append(el('p','فروش: '+cash(x.sale)+' | دریافتی: '+cash(x.received)+' | مانده تاریخی: '+cash(x.balance)+' | مانده تأییدشده: '+cash(x.confirmedRemaining)));if(x.financialComplete)a.append(el('p','هزینه رفت '+cash(x.outboundCost)+' | برگشت '+cash(x.inboundCost)+' | هتل '+cash(x.hotelCost)+' | سود ناخالص '+cash(x.gross)));
 if(prefill&&x.phone)a.append(btn('انتخاب برای پرونده جدید',()=>prefill(x)));out.append(a);}if(page)out.append(btn('قبلی',()=>{page--;draw();}));if((page+1)*25<rows.length)out.append(btn('بعدی',()=>{page++;draw();}));}
 filter.onchange=q.oninput=()=>{page=0;draw();};draw();
}
function finance(host,data){host.append(el('h3','عملکرد منتقل‌شده از اکسل'),el('p','برآیند مدیریتی بر اساس ماه تأمین وجه؛ گزارش تاریخ‌دار از تاریخ ثبت مسافر و تاریخ خرج دفتر استفاده می‌کند. تعداد مسافران فقط از پرونده‌های مالی کامل با تعداد مشخص محاسبه می‌شود. کاهش تعداد لزوماً به معنی لغو سفر نیست.'));const mode=el('select');for(const [v,t] of [['periods','ماهانه تأمین وجه'],['years','سالانه تأمین وجه'],['datedMonths','ماهانه ثبت و خرج'],['weeks','هفتگی ثبت و خرج']]){const o=el('option',t);o.value=v;mode.append(o);}const out=el('div');host.append(mode,out);function draw(){out.replaceChildren();
 const rows=data.periods[mode.value]||[];
 if(['datedMonths','weeks'].includes(mode.value)&&data.periods.years){
  const missing=k=>data.periods.years.reduce((v,x)=>v+x[k],0)-rows.reduce((v,x)=>v+x[k],0);
  if(missing('cases')||missing('officeCount'))out.append(el('p','خارج از جدول به دلیل تاریخ نامشخص | '+fmt(missing('cases'))+' پرونده با فروش '+cash(missing('sale'))+' و دریافتی '+cash(missing('received'))+' | '+fmt(missing('officeCount'))+' سند دفتر به مبلغ '+cash(missing('office'))));
 }
 table(out,[['دوره','پرونده کامل','مسافر ثبت‌شده','تعداد نامعلوم (پرونده)','فروش','دریافتی تاریخی','مانده تاریخی','سود ناخالص','گردش دفتر','هزینه تکمیلی','برآیند تطبیق‌شده'],...(data.periods[mode.value]||[]).map(x=>[x.label,x.cases,x.people,x.unknownPeople,x.sale,x.received,x.balance,x.gross,x.office,x.lateExpense,x.managementResult??'نامشخص'])],'parvan-operational-finance');}mode.onchange=draw;draw();}
function office(host,data){host.append(el('h3','اسناد تاریخی دفتر'),el('p','ماه تأمین وجه و تاریخ خرج مستقل‌اند.'));const q=el('input');q.placeholder='شرح یا ماه تأمین وجه';const out=el('div');host.append(q,out);function draw(){out.replaceChildren();const term=q.value.trim(),rows=data.office.filter(x=>!term||[x.desc,x.withdrawalLabel,x.date].some(v=>String(v??'').includes(term)));table(out,[['ماه تأمین وجه','تاریخ پرداخت','شرح','مبلغ تومان','دسته'],...rows.map(x=>[x.withdrawalLabel,x.date,x.desc,x.amount,x.category])],'parvan-operational-office');}q.oninput=draw;draw();}
function render(host,kind,data,prefill){host.replaceChildren();if(!data?.active){host.append(el('p',data?.failed?'دریافت سوابق ناموفق بود. اتصال به سرور را بررسی کنید.':data?.stale?'نسخه مشترک نیازمند همگام‌سازی مالک است.':data?.locked?'بانک عملیاتی هنوز فعال نشده است.':'هنوز انتقال عملیاتی انجام نشده است.'));return;}if(kind==='customers'&&data.customers)customers(host,data.customers,prefill);else if(kind==='finance'&&data.periods)finance(host,data);else if(kind==='office'&&data.office)office(host,data);}
root.ParvanOperationalUI={render};
})(globalThis);