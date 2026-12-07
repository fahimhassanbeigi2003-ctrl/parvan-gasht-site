'use strict';
const a=require('node:assert/strict'),r=require('./private-contract-source');
const fixture=Buffer.concat([Buffer.from([80,75,3,4]),Buffer.from('[Content_Types].xml word/document.xml')]);
a.deepEqual(r.decode(fixture.toString('base64')),fixture);
a.equal(r.decode('not a file'),null);
a.equal(r.decode(Buffer.from('hello').toString('base64')),null);
a.equal(r.decode(Buffer.alloc(r.MAX+1).toString('base64')),null);
a.equal(r.decode(fixture.toString('base64')+'!'),null);
a.equal(r.uuid('not-a-uuid'),false);
let revision=null;const drafts=new Map();
const query=async(s,args=[])=>{
 if(s.startsWith('CREATE TABLE')||s.startsWith('INSERT INTO private_contract_current')||['BEGIN','COMMIT','ROLLBACK'].includes(s))return {rows:[]};
 if(s.startsWith('SELECT revision FROM'))return {rows:[{revision}]};
 if(s.startsWith('INSERT INTO private_contract_sources')){drafts.set(args[0],{revision:args[0],source:args[1],sha256:args[2],created_at:new Date()});return {rows:[]};}
 if(s.startsWith('UPDATE private_contract_current')){revision=args[0];return {rows:[]};}
 if(s.startsWith('SELECT s.revision')){const draft=drafts.get(revision);if(!draft||args.length&&args[0]!==revision)return {rows:[]};return {rows:[s.includes('octet_length')?{revision:draft.revision,sha256:draft.sha256,created_at:draft.created_at,bytes:draft.source.length}:draft]};}
 throw Error(s);
};
const pool={query,connect:async()=>({query,release(){}})};
(async()=>{a.equal(await r.current(pool),null);const d=await r.save(pool,fixture,null);a.equal(d.bytes,fixture.length);a.equal((await r.current(pool)).revision,d.revision);a.deepEqual(Buffer.from((await r.get(pool,d.revision)).data,'base64'),fixture);a.equal(await r.save(pool,fixture,null),null);const next=await r.save(pool,fixture,d.revision);a.notEqual(next.revision,d.revision);a.equal(await r.get(pool,d.revision),null);drafts.get(next.revision).sha256='invalid';a.equal(await r.get(pool,next.revision),null);})().catch(e=>{console.error(e);process.exit(1)});
