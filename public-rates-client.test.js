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