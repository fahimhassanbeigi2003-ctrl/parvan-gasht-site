'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const filename of fs.readdirSync('.').filter(p=>p.endsWith('.html'))){
 const html=fs.readFileSync(filename,'utf8');
 let i=0;
 for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
   if(/\bsrc\s*=/.test(match[1])||/\btype\s*=\s*["'](?:application\/ld\+json|application\/json)["']/.test(match[1]))continue;
   new vm.Script(match[2],{filename:filename+':inline-'+(++i)});
 }
}
const schedule=require('./assets/rail-schedule-v1');
const booking=fs.readFileSync('booking.html','utf8'),admin=fs.readFileSync('admin.html','utf8'),home=fs.readFileSync('index.html','utf8');
for(const id of ['railExact','railTimes'])assert.ok(booking.includes('id="'+id+'"'));
for(const x of schedule.rows)assert.ok(home.includes(x.name+' '+x.origin));
assert.ok(admin.includes('moneyValue(input.value)'));
console.log('HTML inline scripts and rail integration markers passed');
