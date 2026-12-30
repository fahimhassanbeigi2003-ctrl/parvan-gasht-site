'use strict';
const assert=require('node:assert/strict');
const f=require('./assets/public-rates-v1');
const h={name:'مرتضوی',extra:1200000,rates:[7400000,7700000,6400000,13100000]};
const data={published:true,hotels:[h]}, names=[h.name];
assert.equal(f.rows({published:false},names),null);
assert.equal(f.rows(data,[h.name,'کیانا']),null);
assert.equal(f.rows({...data,hotels:[{...h,extra:-1}]},names),null);
assert.equal(f.amount(f.rows(data,names)[h.name],'raja',2),7400000);
assert.equal(f.amount(f.rows(data,names)[h.name],'raja',4),9800000);
assert.equal(f.amount(null,'raja',2),null);
console.log('Public rate validation checks passed');

for(let n=2;n<=8;n++)assert.equal(f.amount(f.rows(data,names)[h.name],'raja',n),7400000+(n-2)*1200000);assert.equal(f.amount(h,'raja',9),null);

// The Dey 1405 rate sheet, public catalogue, booking selector, and API must agree.
const fs=require('node:fs');
const catalog=require('./demo-catalog.json');
const current=require('./assets/public-rates-v2');
const bookingFlow=require('./assets/booking-flow-v2');
const inquiry=require('./live-inquiry-rules');
const homeFile=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8');
const bookingFile=fs.readFileSync(require('node:path').join(__dirname,'booking.html'),'utf8');
const tourFile=fs.readFileSync(require('node:path').join(__dirname,'tour-mashhad.html'),'utf8');
const homeHotels=JSON.parse(homeFile.match(/const hotels = (\[[^\n]+\]);/)[1]);
const bookingHotels=JSON.parse(bookingFile.match(/var HOTELS=(\[[^\n]+\]);/)[1]);
const names2=catalog.hotels.map(x=>x.name);
assert.equal(names2.length,11);
assert.deepEqual(homeHotels.map(x=>x.name),names2);
assert.deepEqual(bookingHotels.map(x=>x[0]),names2);
const numeric=s=>Number(s.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/\D/g,''));
const table=Object.fromEntries([...tourFile.matchAll(/<tr><th scope="row">([^<]+)<\/th>(.*?)<\/tr>/g)].map(m=>[m[1],[...m[2].matchAll(/<td class="rate-number">([^<]+)<\/td>/g)].map(x=>numeric(x[1]))]));
assert.equal(Object.keys(table).length,11);
for(const entry of catalog.hotels){
 const home=homeHotels.find(x=>x.name===entry.name),book=bookingHotels.find(x=>x[0]===entry.name);
 assert.deepEqual([...entry.rates,entry.extra],table[entry.name],entry.name);
 assert.deepEqual(Object.values(home.prices),entry.rates,entry.name);
 assert.equal(home.extra,entry.extra);
 assert.deepEqual(book[6].map(x=>Math.round(x*1e6)),entry.rates,entry.name);
 assert.equal(Math.round(book[5]*1e6),entry.extra);
 assert.equal(home.meal,book[2]);
}
const rez='رز طلایی',rates=current.rows({published:true,hotels:catalog.hotels},names2);
assert.equal(current.amount(rates[rez],'ghadir',2),8800000);
assert.equal(current.amount(rates[rez],'six',3),9000000);
assert.equal(bookingFlow.fromSearch('?hotel='+encodeURIComponent(rez),names2).hotel,rez);
assert.equal(inquiry.clean({token:'a'.repeat(64),hotel:rez,train:'ghadir',nights:2,date:'',adult:1,young:0,child:0,infant:0,consent:true}).hotel,rez);
assert.ok(!bookingFile.includes('gohar-19.jpg')&&!bookingFile.includes('گوهر'),'unrelated hotel removed from booking');
console.log('Dey rate sheet, eleven hotel names, reserve link and API checks passed');
