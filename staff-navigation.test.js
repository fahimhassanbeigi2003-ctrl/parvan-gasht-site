'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),policy=require('./access-policy'),nav=require('./assets/staff-navigation-v1');
for(const [role,grants] of Object.entries(policy.grants)){const items=nav.visible({role},grants);assert.equal(new Set(items.map(x=>x.id)).size,items.length);assert.equal(items.some(x=>x.id==='archive'),role==='owner');assert.equal(items.some(x=>x.id==='team'),role==='owner');assert.equal(items.some(x=>x.id==='finance'),grants.includes('finance.read'));assert.equal(items.some(x=>x.id==='online'),grants.includes('bookings.read'));assert.equal(items.some(x=>x.id==='voucher'),grants.some(g=>['contracts.manage','contracts.draft'].includes(g)));assert.equal(nav.choose('unknown',items),null);assert.equal(items.some(x=>x.id==='counter'),grants.includes('crm.write'));assert.equal(items.some(x=>x.id==='customers'),grants.includes('crm.read'));}
assert.equal(nav.visible(null,[]).length,0);
const html=fs.readFileSync('staff.html','utf8'),js=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];new vm.Script(js);
for(const item of nav.modules.filter(x=>x.target))assert.ok(html.includes('id="'+item.target+'"')||html.includes("'"+item.target+"'"),item.target);
assert.ok(fs.readFileSync('server.js','utf8').includes("'assets/staff-navigation-v1.js'"));
console.log('CRM navigation role visibility and page syntax passed');
