(function(root){
'use strict';
const h=typeof module!=='undefined'&&module.exports?require('./historical-analytics-v1'):root.ParvanHistorical;
const docs=typeof module!=='undefined'&&module.exports?require('./operations-documents-v1'):root.ParvanDocuments;
const mother=typeof module!=='undefined'&&module.exports?require('./mother-system-v1'):root.ParvanMother;
const categories={expense:'هزینه عمومی دفتر',income:'درآمد مستقل دفتر',transfer:'انتقال وجه / تسویه داخلی',direct:'هزینه مستقیم تور (قبلاً منظور شده)',other:'سایر / خارج از سود',unknown:'نیازمند بررسی'};
const id=r=>JSON.stringify([r.kind,r.sheet,r.row]);
const norm=x=>String(x??'').replace(/[يى]/g,'ی').replace(/ك/g,'ک').trim();
const num=x=>Number.isSafeInteger(x);
const value=(r,k)=>r.cells?.[k]?.value;
function entries(records){
 const seen=new Set(),out=[];
 for(const r of records){if(r.kind!=='office'||!h.period(r.sheet)||!Number.isInteger(r.row)||seen.has(id(r)))continue;seen.add(id(r));const desc=value(r,'A'),amount=value(r,'B');if(typeof desc!=='string'||!desc.trim()||norm(desc)==='شرح'||/جمع|مجموع/.test(norm(desc))||!num(amount)||amount<0)continue;
 const date=h.officeDate(value(r,'C'),h.period(r.sheet));out.push({id:id(r),sheet:r.sheet,row:r.row,desc,amount,date:date?.date??null,dateSource:date?.source??null,withdrawalPeriod:h.period(r.sheet).key,withdrawalLabel:h.period(r.sheet).label});}
 return out;
}
function empty(){return {version:1,balances:{},office:{},operations:docs.clean(undefined),mother:mother.clean(undefined,[])};}
function clean(records,b){
 if(!b||b.version!==1||!b.balances||!b.office||Array.isArray(b.balances)||Array.isArray(b.office))return null;
 const operations=docs.clean(b.operations);if(!operations)return null;
 const data=h.analyze(records),allowed=new Map(data.pending.map(p=>[id({...p,kind:'customers'}),p])),off=new Set(entries(records).map(x=>x.id)),out=empty();
 for(const [k,v] of Object.entries(b.balances)){const p=allowed.get(k);if(!p||!v||!num(v.remaining)||v.remaining<0||p.balance<0||v.remaining>p.balance||typeof v.note!=='string'||v.note.length>300)return null;out.balances[k]={remaining:v.remaining,note:v.note};}
 for(const [k,v] of Object.entries(b.office)){if(!off.has(k)||!Object.hasOwn(categories,v)||v==='unknown')return null;out.office[k]=v;}
 const extra=mother.clean(b.mother,data.profiles);if(!extra)return null;out.operations=operations;out.mother=extra;return out;
}
function summarize(records,review,mode='periods',year='',prepared=null){
 const data=prepared?.data??h.analyze(records),out=data[mode].filter(x=>!year||x.key.startsWith(year)).map(x=>({...x,confirmedExpense:0,confirmedIncome:0,unclassified:0,excluded:0,classifiedCount:0,officeRows:0,reviewedResult:null})),map=new Map(out.map(x=>[x.key,x]));
 for(const e of (prepared?.office??entries(records))){const p=h.period(e.sheet);const k=mode==='years'?String(p.year):mode==='periods'?p.key:mode==='datedMonths'?e.date?.slice(0,7):e.date?h.week(e.date).key:null;const row=map.get(k);if(!row)continue;row.officeRows++;const c=review.office[e.id];if(c==='expense'){row.confirmedExpense+=e.amount;row.classifiedCount++;}else if(c==='income'){row.confirmedIncome+=e.amount;row.classifiedCount++;}else if(c&&c!=='unknown'){row.excluded+=e.amount;row.classifiedCount++;}else row.unclassified+=e.amount;}
 for(const r of out){if(r.officeRows&&r.officeRows===r.classifiedCount&&r.officeMissingAmount===0&&r.customerSheetCount&&r.officeSheetCount&&['periods','years'].includes(mode))r.reviewedResult=r.gross-r.confirmedExpense+r.confirmedIncome;}
 let unresolved=0,confirmed=0,credit=0,reviewed=0;for(const p of data.pending){if(year&&!h.period(p.sheet).key.startsWith(year))continue;if(p.balance<0){credit+=-p.balance;continue;}const v=review.balances[id({...p,kind:'customers'})];if(v){reviewed++;confirmed+=v.remaining;}else unresolved+=p.balance;}
 return {rows:out,unresolved,confirmed,credit,reviewed};
}
const api={categories,id,entries,empty,clean,summarize};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanReview=api;
})(typeof globalThis!=='undefined'?globalThis:this);