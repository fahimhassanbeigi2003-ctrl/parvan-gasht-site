'use strict';
const a=require('node:assert/strict'),h=require('./assets/historical-analytics-v1'),nav=require('./assets/staff-navigation-v1'),policy=require('./access-policy');
const row=(kind,sheet,n,values,candidate=false)=>({kind,sheet,row:n,candidate,cells:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))});
const c=(n,over={},sheet='اردیبهشت 404')=>row('customers',sheet,n,{B:'مسافر آزمایشی '+n,C:2,D:'1404/02/03',E:'1404/02/08',F:'1404/02/10',G:1000,H:1000,I:'هتل نمونه',J:2000,K:8000,L:6000,M:2000,N:4000,...over},true);
a.deepEqual(h.period('اردیبهشت 404').months,[2]);a.deepEqual(h.period('تیرومرداد403').months,[4,5]);a.equal(h.period('برآیند سالیانه'),null);
a.deepEqual(h.officeDate('چهاردهم مرداد',h.period('تیرومرداد403')),{date:'1403/05/14',source:'sheet-year'});
a.equal(h.officeDate('خردادماه',h.period('فروردین 405')),null);
a.equal(h.officeDate('14',h.period('تیرومرداد403')),null);
a.equal(h.officeDate('۳۱',h.period('آبان 404')),null);
a.equal(h.week('1404/02/03').key,'1404/01/30');
const r=h.analyze([c(3),c(3),c(4,{D:'دوره دوم',L:8000,M:0}),c(5,{N:999}),row('customers','برآیند سالیانه',9,{B:'جمع سال',K:16000},true),row('office','اردیبهشت 404',2,{A:'اجاره',B:2500,C:'3 اردیبهشت'}),row('office','اردیبهشت 404',3,{A:'جمع',B:2500}),row('office','اردیبهشت 404',4,{A:'حقوق',C:'5'}),row('office','اردیبهشت 404',5,{D:'از حساب دفتر'}),row('office','اردیبهشت 404',6,{A:'چک',B:500,C:'ماه نامعلوم'})]);
a.equal(r.years.length,1);const y=r.years[0];a.equal(y.cases,2);a.equal(y.people,4);a.equal(y.sale,16000);a.equal(y.received,14000);a.equal(y.balance,2000);a.equal(y.direct,8000);a.equal(y.gross,8000);a.equal(y.office,3000);a.equal(y.officeDifference,500);a.equal(y.preliminaryResult,5000);
a.equal(r.profiles.length,3);a.equal(r.pending.length,1);a.equal(r.exclusions.duplicate,1);a.equal(r.exclusions.financialIncomplete,1);a.equal(r.exclusions.customerDateUnknown,1);a.equal(r.exclusions.officeDateUnknown,1);a.equal(r.exclusions.officeNonNumeric,1);a.equal(r.weeks.reduce((n,x)=>n+x.cases,0),1);a.equal(r.datedMonths.reduce((n,x)=>n+x.cases,0),1);a.equal(h.search(r.profiles,'هتل نمونه').length,3);a.equal(h.search(r.profiles,'مسافر آزمایشی ۴').length,1);a.equal(h.search(r.profiles,' ').length,0);
for(const role of Object.keys(policy.grants)){a.equal(nav.visible({role},policy.grants[role]).some(x=>x.id==='historical'),role==='owner');}
console.log('Historical analytics: correct month names, source arithmetic, weekly coverage, subtotal exclusion, duplicate prevention, profiles and owner restriction passed');
