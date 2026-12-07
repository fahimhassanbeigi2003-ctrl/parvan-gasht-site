'use strict';
const a=require('node:assert/strict'),stay=require('./assets/stay-plan-v1'),r=require('./live-inquiry-rules'),policy=require('./access-policy');
const mixed=[{beds:4,quantity:1},{beds:3,quantity:1}];
a.deepEqual(stay.rooms(mixed,7),{items:[{beds:3,quantity:1},{beds:4,quantity:1}],capacity:7,count:2});
a.equal(stay.rooms(mixed,8),null);a.equal(stay.rooms([{beds:3,quantity:1},{beds:3,quantity:1}],5),null);a.equal(stay.rooms([{beds:4,quantity:-1}],1),null);a.equal(stay.rooms([{beds:4,quantity:1.5}],1),null);
a.deepEqual(stay.meals('fullboard',2),{plan:'fullboard',breakfast:2,lunch:2,dinner:2});a.deepEqual(stay.meals('breakfast',4),{plan:'breakfast',breakfast:4,lunch:0,dinner:0});a.equal(stay.meals('pending',2).breakfast,null);a.equal(stay.meals('invalid',2),null);a.equal(stay.meals('fullboard',9),null);
const b={token:'a'.repeat(64),hotel:'مرتضوی',train:'raja',nights:2,date:'1405/09/20',adult:7,young:0,child:0,infant:0,roomPlan:mixed,mealPlan:'fullboard',channel:'instagram',consent:true},today={y:1405,m:9,d:15};
const trip=r.clean(b,today);a.ok(trip);a.equal(trip.rooms,2);a.equal(trip.mealPlan,'fullboard');a.equal(trip.channel,'instagram');a.equal(r.clean({...b,adult:8},today),null);a.equal(r.clean({...b,channel:'arbitrary'},today),null);a.equal(r.clean({...b,mealPlan:'other'},today),null);a.equal(r.same(trip,r.clean({...b,roomPlan:[...mixed].reverse()},today)),true);a.equal(r.same(trip,r.clean({...b,mealPlan:'breakfast'},today)),false);
a.equal(policy.allowed('site_manager','finance.read'),false);a.equal(policy.allowed('passenger','own.booking.read',{accountId:'one',resourceAccountId:'two'}),false);
