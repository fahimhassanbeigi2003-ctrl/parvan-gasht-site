'use strict';
const assert=require('node:assert/strict'),r=require('./gallery-rules');
const v={slot:1,destination:'kish',caption:'تور کیش'};
assert.equal(r.metadata(v).caption,'تور کیش');
assert.equal(r.metadata({...v,slot:7}),null);
assert.equal(r.metadata({...v,destination:'../admin'}),null);
assert.equal(r.metadata({...v,caption:'<img>'}),null);
assert.equal(r.metadata({...v,caption:'x'.repeat(91)}),null);
assert.equal(r.jpeg(new Uint8Array(30)),false);
const sample=Uint8Array.from([255,216,255,192,0,11,8,0,100,0,100,1,1,17,0,255,218,0,8,1,1,0,0,63,0,1,2,3,4,255,217]);
assert.equal(r.jpeg(sample),true);
const large=sample.slice();large[9]=10;assert.equal(r.jpeg(large),false);
assert.equal(r.jpeg(sample.slice(0,-2)),false);
console.log('Gallery metadata and JPEG header checks passed');

assert.equal(r.metadata({...v,slot:7,destination:'mashhad'}).slot,7);assert.equal(r.metadata({...v,slot:17,destination:'mashhad'}).slot,17);assert.equal(r.metadata({...v,slot:18,destination:'mashhad'}),null);