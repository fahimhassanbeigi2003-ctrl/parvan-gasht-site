'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),net=require('node:net'),{spawn}=require('node:child_process'),r=require('./assets/inquiry-v2'),crm=require('./crm-counter');
a.equal(r.date('۱۴۰۵۱۰۰۲'),'1405/10/02');
a.equal(r.date('1405/9/2'),'1405/09/02');
a.equal(r.date('1405/12/30'),null);
a.equal(r.date('1403/12/30'),'1403/12/30');
a.equal(r.dayNumber('1405/10/04')-r.dayNumber('1405/10/02'),2);
a.equal(r.dayNumber('1404/01/01')-r.dayNumber('1403/12/30'),1);
a.equal(r.daysInMonth(1403,12),30);a.equal(r.daysInMonth(1405,12),29);
const trip={destination:'مشهد',hotel:'هتل آزمایشی',date:'۱۴۰۵۱۰۰۲',companions:[]};
a.equal(crm.cleanTrip(trip,'test').date,'1405/10/02');a.equal(crm.cleanTrip({...trip,date:'1405/12/30'},'test'),null);
const files=['index.html','portal.html','staff.html','admin.html','passenger.html','booking.html'];
for(const name of files){const h=fs.readFileSync(name,'utf8');a.ok(h.includes('/assets/parvan-experience-v1.css'),name);if(name!=='portal.html')a.ok(h.includes('href="/portal.html"'),name);for(const match of h.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(match[0].startsWith('<script type="application/ld+json"'))continue;if(match[1].trim())new vm.Script(match[1],{filename:name});}}
const h=fs.readFileSync('staff.html','utf8');for(const selector of ['id="crmTravelDate"','name="arrival"','name="departure"','name="issuedDate"'])a.ok(h.includes(selector+' data-jalali-date data-pg-picker="1"'));a.ok(h.includes('end-start!==n'));a.ok(h.includes('pg-voucher-head'));
const home=fs.readFileSync('index.html','utf8');for(const id of ['destinations','booking','services','contact'])a.ok(home.includes('id="'+id+'"'));
const portal=fs.readFileSync('portal.html','utf8');for(const path of ['/staff.html','/admin.html','/passenger.html','https://parvangasht.ir'])a.ok(portal.includes('href="'+path+'"'));
async function main(){
 const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),DATABASE_URL:'',STAFF_MODE:'disabled',ADMIN_PASSWORD:''},stdio:'ignore'});try{
 const base='http://127.0.0.1:'+port;let up=false;for(let i=0;i<80;i++){try{await fetch(base+'/portal.html',{signal:AbortSignal.timeout(600)});up=true;break;}catch{await new Promise(r=>setTimeout(r,100));}}a.ok(up,'local server startup');
 for(const path of ['/','/portal.html','/staff.html','/admin.html','/passenger.html','/booking.html','/blog-qazvin-trains.html','/blog-organizational-travel.html','/assets/passenger-registration-v1.js','/assets/campaign-v1.css','/assets/parvan-experience-v1.css','/assets/inquiry-v2.js?v=3','/images/brand/logo-v1.png']){const res=await fetch(base+path);a.equal(res.status,200,path);if(['/portal.html','/staff.html','/admin.html','/passenger.html'].includes(path)){a.equal(res.headers.get('cache-control'),'no-store');a.match(res.headers.get('x-robots-tag'),/noindex/);}await res.arrayBuffer();}
 const locked=await fetch(base+'/api/staff/crm');a.equal(locked.status,503);a.equal((await fetch(base+'/crm-counter.js')).status,404);
 console.log('Portal links, date validation, page scripts and HTTP route smoke checks passed');
 }finally{child.kill('SIGTERM');}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
