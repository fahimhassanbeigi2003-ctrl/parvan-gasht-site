(function(root){
'use strict';
const trains=['raja','ghadir','six','fadaak'];
function normalizeTrip(value,knownHotels){
 const hotel=typeof value.hotel==='string'&&knownHotels.includes(value.hotel)?value.hotel:'';
 const train=trains.includes(value.train)?value.train:'raja';
 const nights=String(value.nights)==='4'?4:2;
 const n=Number(value.count),count=Number.isInteger(n)&&n>=1&&n<=27?n:1;
 return {hotel,train,nights,count,manual:count>=12};
}
function bookingHref(value,knownHotels){const x=normalizeTrip(value,knownHotels);return '/booking.html?'+['hotel','train','nights','count'].map(k=>k+'='+encodeURIComponent(x[k])).join('&');}
function fromSearch(search,knownHotels){const data={};for(const p of String(search).replace(/^\?/,'').split('&')){const i=p.indexOf('=');if(i<0)continue;const k=p.slice(0,i);if(!['hotel','train','nights','count'].includes(k))continue;try{data[k]=decodeURIComponent(p.slice(i+1).replace(/\+/g,' '))}catch{}}return normalizeTrip(data,knownHotels);}
const api={trains,normalizeTrip,bookingHref,fromSearch};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanFlow=api;
})(typeof globalThis!=='undefined'?globalThis:this);