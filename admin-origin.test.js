'use strict';
const assert=require('node:assert/strict');
const {allowedPost}=require('./admin-origin');
const h={'content-type':'application/json','sec-fetch-site':'same-origin'};
for(const origin of ['https://parvangashtcaspian.ir','https://parvan-gasht.liara.run'])assert.equal(allowedPost({...h,origin}),true);
for(const origin of ['https://parvangasht.ir','http://parvangashtcaspian.ir','https://parvangashtcaspian.ir.example.com','null',undefined])assert.equal(allowedPost({...h,origin}),false);
assert.equal(allowedPost({...h,origin:'https://parvangashtcaspian.ir','content-type':'text/plain'}),false);
assert.equal(allowedPost({...h,origin:'https://parvangashtcaspian.ir','sec-fetch-site':'cross-site'}),false);
console.log('Admin origin checks passed');
