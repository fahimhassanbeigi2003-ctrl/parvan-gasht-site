'use strict';
const fs=require('node:fs');
const path=require('node:path');
const pricing=require('./pricing');
const {TERMS}=require('./demo-contract');
const {rows}=require('./assets/rail-schedule-v1');
const read=file=>fs.readFileSync(path.join(__dirname,file));
function build(){
 const hotels=pricing.catalog.hotels.map(h=>({
  name:h.name,
  prices:[2,4].map(n=>['raja','ghadir','six','fadaak'].map((group,i)=>pricing.quote(h,i,n,1).unit))
 }));
 const data={hotels,trains:rows.map(r=>({...r,rate:['raja','ghadir','six','fadaak'].indexOf(r.group)})),terms:TERMS};
 const font='node_modules/@fontsource-variable/vazirmatn/';
 const parts={
  DATA:JSON.stringify(data).replace(/</g,'\\u003c'),
  FONT:read(font+'files/vazirmatn-arabic-wght-normal.woff2').toString('base64'),
  LICENSE:read(font+'LICENSE').toString().replace(/--/g,'—'),
  LOGO:read('images/brand/logo-v1.png').toString('base64'),
  ART:read('images/brand/hero-train-v1.webp').toString('base64')
 };
 return read('booking-lab.template').toString().replace(/@@(\w+)@@/g,(_,name)=>parts[name]);
}
module.exports=build;
if(require.main===module)process.stdout.write(build());
