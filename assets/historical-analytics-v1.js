(function(root){
'use strict';
const dates=typeof module!=='undefined'&&module.exports?require('./inquiry-v2'):root.ParvanInquiry;
const months=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const norm=s=>String(s??'').normalize('NFKC').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/آ/g,'ا').replace(/[\u200c\u200d]/g,' ').replace(/\s+/g,' ').trim();
const get=(r,k)=>r.cells?.[k]?.value;
const num=x=>typeof x==='number'&&Number.isSafeInteger(x);
function period(sheet){
 const s=norm(sheet),m=s.match(/1?(40[345])$/);if(!m)return null;const year=1000+Number(m[1]),stem=s.slice(0,m.index).replace(/[\s_-]/g,'').replace(/ماه$/,''),hits=stem==='تیرومرداد'?[4,5]:months.map((x,i)=>norm(x)===stem?i+1:0).filter(Boolean);
 if(!hits.length)return null;
 return {year,months:hits,key:year+'/'+hits.map(x=>String(x).padStart(2,'0')).join('+'),label:hits.map(i=>months[i-1]).join(' و ')+' '+year};
}
function normalizedDate(value){return dates.date(norm(value))||null;}
const ord={'اول':1,'یکم':1,'دوم':2,'سوم':3,'چهارم':4,'پنجم':5,'ششم':6,'هفتم':7,'هشتم':8,'نهم':9,'دهم':10,'یازدهم':11,'دوازدهم':12,'سیزدهم':13,'چهاردهم':14,'پانزدهم':15,'شانزدهم':16,'هفدهم':17,'هجدهم':18,'نوزدهم':19,'بیست':20,'بیستم':20,'بیستویکم':21,'بیستویک':21,'بیستودوم':22,'بیستودو':22,'بیستوسوم':23,'بیستوسه':23,'بیستوچهارم':24,'بیستوچهار':24,'بیستوپنجم':25,'بیستوپنج':25,'بیستوششم':26,'بیستوشش':26,'بیستوهفتم':27,'بیستوهفت':27,'بیستوهشتم':28,'بیستوهشت':28,'بیستونهم':29,'بیستونه':29,'سیام':30,'سی':30,'سیویکم':31,'سیویک':31};
function officeDate(value,p){
 const s=norm(value),full=normalizedDate(s);if(full)return {date:full,source:'full'};
 if(!s||!p)return null;
 // Partial dates only when a day is explicit. Never infer day from a month name alone.
 const monthHits=months.map((x,i)=>({name:norm(x),i:i+1})).filter(x=>s.includes(x.name)).filter((x,_,all)=>!all.some(y=>y.name!==x.name&&y.name.includes(x.name))).map(x=>x.i);
 if(monthHits.length>1)return null;
 const month=monthHits[0]??(p.months.length===1?p.months[0]:null);if(!month)return null;
 const rest=s.replace(monthHits.length?norm(months[month-1]):'\u0000','').replace(/ماه/g,'').replace(/\s/g,'');
 const day=/^\d{1,2}$/.test(rest)?Number(rest):ord[rest];if(!day)return null;
 // Year is from the workbook tab, not a fully specified transaction date.
 const d=normalizedDate(p.year+'/'+month+'/'+day);return d?{date:d,source:monthHits.length?'sheet-year':'sheet-month-year'}:null;
}
const fmt=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
function week(date){const n=dates.dayNumber(date);if(n===null)return null;const weekday=new Date(n*86400000+43200000).getUTCDay();const start=n-(weekday+1)%7;const d=x=>{const p=Object.fromEntries(fmt.formatToParts(new Date(x*86400000+43200000)).map(q=>[q.type,q.value]));return p.year+'/'+p.month+'/'+p.day;};return {key:d(start),label:d(start)+' — '+d(start+6)};}
function blank(key,label){return {key,label,cases:0,people:0,unknownPeople:0,sale:0,received:0,balance:0,direct:0,gross:0,office:0,officeCount:0,officeMissingAmount:0,officeInferredDate:0,officeUndated:0,customerUndated:0,losses:0,open:0,officeReported:null,officeDifference:null,customerSheetCount:0,officeSheetCount:0};}
function add(b,r){if(r.type==='customer'){b.cases++;b.people+=r.people??0;b.unknownPeople+=r.people===null?1:0;b.sale+=r.sale;b.received+=r.received;b.balance+=r.balance;b.direct+=r.direct;b.gross+=r.gross;b.losses+=r.gross<0?1:0;b.open+=r.balance!==0?1:0;b.customerUndated+=r.date?0:1;}else if(r.type==='office'){b.officeCount++;b.office+=r.amount;b.officeInferredDate+=r.date&&r.dateSource!=='full'?1:0;b.officeUndated+=r.date?0:1;}else if(r.type==='missing-office')b.officeMissingAmount++;}
function finish(b){return {...b,officeDifference:b.officeReported===null?null:b.office-b.officeReported,margin:b.sale?Math.round(b.gross/b.sale*10000)/100:null,preliminaryResult:b.officeSheetCount&&b.customerSheetCount?b.gross-b.office:null};}
function analyze(records){
 const periods=new Map(),datedMonths=new Map(),years=new Map(),weeks=new Map(),officeSheets=new Map(),names=[],seen=new Set(),pending=[],exclusions={duplicate:0,financialIncomplete:0,officeNonNumeric:0,customerDateUnknown:0,officeDateUnknown:0,officeDateInferred:0};
 function at(map,k,label){if(!map.has(k))map.set(k,blank(k,label));return map.get(k);}
 for(const raw of records||[]){
  if(!raw||!['customers','office'].includes(raw.kind)||!Number.isInteger(raw.row)||!raw.cells)continue;
  const p=period(raw.sheet);if(!p)continue;
  const id=raw.kind+'|'+raw.sheet+'|'+raw.row;if(seen.has(id)){exclusions.duplicate++;continue;}seen.add(id);
  const a=at(periods,p.key,p.label),y=at(years,String(p.year),String(p.year));
  if(raw.kind==='customers'){
   const name=get(raw,'B');if(raw.row<=2||typeof name!=='string'||!name.trim()||/^(نام مسافر|جمع|مجموع|کارمزد)/.test(norm(name)))continue;
   const d=normalizedDate(get(raw,'D')),people=get(raw,'C'),v=k=>get(raw,k);
   const full=raw.candidate===true&&['G','H','J','K','L','M','N'].every(k=>num(v(k)))&&v('K')-v('L')===v('M')&&v('K')-v('G')-v('H')-v('J')===v('N')&&['G','H','J','K','L'].every(k=>v(k)>=0);
   const profile={sheet:raw.sheet,row:raw.row,name,people:num(people)&&people>0?people:null,registered:get(raw,'D')??null,outbound:get(raw,'E')??null,returnDate:get(raw,'F')??null,hotel:get(raw,'I')??null,financialComplete:full,sale:num(v('K'))?v('K'):null,received:num(v('L'))?v('L'):null,balance:num(v('M'))?v('M'):null,gross:num(v('N'))?v('N'):null,outboundCost:num(v('G'))?v('G'):null,inboundCost:num(v('H'))?v('H'):null,hotelCost:num(v('J'))?v('J'):null};
   names.push(profile);
   if(!full){exclusions.financialIncomplete++;continue;}
   const r={type:'customer',people:profile.people,date:d,sale:v('K'),received:v('L'),balance:v('M'),direct:v('G')+v('H')+v('J'),gross:v('N')};
   add(a,r);add(y,r);if(r.balance!==0)pending.push(profile);
   if(d){const w=week(d);add(at(weeks,w.key,w.label),r);const k=d.slice(0,7);add(at(datedMonths,k,months[Number(k.slice(5))-1]+' '+k.slice(0,4)),r);}else exclusions.customerDateUnknown++;
  }else{
   const desc=get(raw,'A'),amount=get(raw,'B'),sheetId=raw.sheet;
   if(!officeSheets.has(sheetId))officeSheets.set(sheetId,{period:p,reported:null,rows:0,sum:0});
   const sh=officeSheets.get(sheetId);if(typeof desc!=='string'||!desc.trim()||norm(desc)==='شرح')continue;
   if(/جمع|مجموع/.test(norm(desc))){if(/^جمع$/.test(norm(desc))&&num(amount))sh.reported=amount;continue;}
   if(!num(amount)||amount<0){exclusions.officeNonNumeric++;add(a,{type:'missing-office'});add(y,{type:'missing-office'});continue;}
   sh.rows++;sh.sum+=amount;
   const d=officeDate(get(raw,'C'),p),r={type:'office',amount,date:d?.date??null,dateSource:d?.source??null};add(a,r);add(y,r);
   if(d){if(d.source!=='full')exclusions.officeDateInferred++;const w=week(d.date);add(at(weeks,w.key,w.label),r);const k=d.date.slice(0,7);add(at(datedMonths,k,months[Number(k.slice(5))-1]+' '+k.slice(0,4)),r);}else exclusions.officeDateUnknown++;
  }
 }
 const customerSheets=new Set((records||[]).filter(r=>r.kind==='customers'&&period(r.sheet)).map(r=>r.sheet));
 for(const name of customerSheets){const p=period(name);at(periods,p.key,p.label).customerSheetCount++;at(years,String(p.year),String(p.year)).customerSheetCount++;}
 for(const sh of officeSheets.values()){const p=sh.period;for(const b of [at(periods,p.key,p.label),at(years,String(p.year),String(p.year))]){b.officeSheetCount++;if(sh.reported!==null)b.officeReported=(b.officeReported??0)+sh.reported;}}
 // A reported subtotal is comparable only when every tab in the selected period has a total.
 for(const b of [...periods.values(),...years.values()]){const relevant=[...officeSheets.values()].filter(s=>String(s.period.year)===b.key||s.period.key===b.key);if(relevant.some(s=>s.reported===null))b.officeReported=null;}
 const sorted=m=>[...m.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(finish);
 return {years:sorted(years),periods:sorted(periods),datedMonths:sorted(datedMonths),weeks:sorted(weeks),profiles:names,pending,exclusions,officeSheets:[...officeSheets].map(([sheet,s])=>({sheet,period:s.period.key,rows:s.rows,amount:s.sum,reported:s.reported,difference:s.reported===null?null:s.sum-s.reported}))};
}
function search(profiles,q){const s=norm(q);if(s.length<2)return [];return profiles.filter(p=>[p.name,p.hotel,p.sheet,p.registered,p.outbound,p.returnDate].some(v=>norm(v).includes(s)));}
const api={period,officeDate,week,analyze,search};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanHistorical=api;
})(typeof globalThis!=='undefined'?globalThis:this);