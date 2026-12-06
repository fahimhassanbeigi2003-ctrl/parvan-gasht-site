'use strict';const a=require('node:assert/strict'),r=require('./assets/inquiry-v2');a.equal(r.date('۱۴۰۵/۹/۲۰'),'1405/09/20');a.equal(r.date('09121234567'),null);a.equal(r.date('1405/13/1'),null);a.equal(r.date('1405/12/31'),null);a.equal(r.count('۲'),2);a.equal(r.count('1e1'),null);a.equal(r.party({total:5,young:1,child:1,infant:1}).adult,2);a.equal(r.party({total:1,young:2,child:0,infant:0}),null);a.equal(r.party({total:12,young:0,child:0,infant:0}).manual,true);a.equal(r.ages('۵ و ۹ سال'),'5 و 9 سال');a.equal(r.ages('09121234567'),null);a.equal(r.ages('علی'),null);a.equal(r.ages('۸ ماه'),'8 ماه');
a.equal(r.maskDate('1405'),'۱۴۰۵/');
a.equal(r.maskDate('۱۴۰۵۰۹'),'۱۴۰۵/۰۹/');
a.equal(r.maskDate('١٤٠٥٠٩٢٠'),'۱۴۰۵/۰۹/۲۰');
a.equal(r.maskDate('1405/09/20',false),'۱۴۰۵/۰۹/۲۰');
a.equal(r.maskDate('1405/',false),'۱۴۰۵');
a.equal(r.date(r.maskDate('14050920')),'1405/09/20');
const handlers={};const el={dataset:{},value:'',addEventListener(k,f){handlers[k]=f;},setSelectionRange(i){this.selectionStart=i;}};
r.bindDate(el);for(const c of '14050920'){el.value+=c;el.selectionStart=el.value.length;handlers.input({inputType:'insertText'});}
a.equal(el.value,'۱۴۰۵/۰۹/۲۰');
el.value='۱۴۰۵/۰۹/';el.selectionStart=el.value.length;handlers.input({inputType:'deleteContentBackward'});a.equal(el.value,'۱۴۰۵/۰۹');
