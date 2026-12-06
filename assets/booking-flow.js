(function(root){
'use strict';
const trains=['raja','ghadir','six','fadaak'];
function normalizeTrip(value,knownHotels){
 const hotel=typeof value.hotel==='string'&&knownHotels.includes(value.hotel)?value.hotel:'';
 const train=trains.includes(value.train)?value.train:'raja';
 const nn=Number(value.nights),nights=Number.isInteger(nn)&&nn>=2&&nn<=8?nn:2;
 const rr=Number(value.roomBeds),roomBeds=Number.isInteger(rr)&&rr>=2&&rr<=7?rr:2;
 const rc=Number(value.rooms),rooms=Number.isInteger(rc)&&rc>=1&&rc<=11?rc:1;
 const date=typeof value.date==='string'&&/^1[34]\d{2}\/\d{2}\/\d{2}$/.test(value.date)?value.date:'';
 const n=Number(value.count),count=Number.isInteger(n)&&n>=1&&n<=27?n:1;
 return {hotel,train,nights,count,roomBeds,rooms,date,manual:count>=12};
}
function bookingHref(value,knownHotels){const x=normalizeTrip(value,knownHotels);return '/booking.html?'+['hotel','train','nights','count','roomBeds','rooms','date'].map(k=>k+'='+encodeURIComponent(x[k])).join('&');}
function fromSearch(search,knownHotels){const data={};for(const p of String(search).replace(/^\?/,'').split('&')){const i=p.indexOf('=');if(i<0)continue;const k=p.slice(0,i);if(!['hotel','train','nights','count','roomBeds','rooms','date'].includes(k))continue;try{data[k]=decodeURIComponent(p.slice(i+1).replace(/\+/g,' '))}catch{}}return normalizeTrip(data,knownHotels);}
const api={trains,normalizeTrip,bookingHref,fromSearch};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanFlow=api;
})(typeof globalThis!=='undefined'?globalThis:this);