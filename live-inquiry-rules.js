'use strict';
const catalog=require('./demo-catalog.json'),calendar=require('./passenger-rules');
const rail=require('./assets/rail-schedule-v1'),stay=require('./assets/stay-plan-v1');
const hotels=new Set(catalog.hotels.map(x=>x.name)),trains=['raja','ghadir','six','fadaak'];
const statuses=['new','reviewing','reviewed','closed'],moves={new:['reviewing','closed'],reviewing:['reviewed','closed'],reviewed:['reviewing','closed'],closed:[]};
const tokenValid=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const idValid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
function clean(b,today=calendar.jalali(new Date())){
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['token','hotel','train','railId','nights','roomBeds','rooms','roomPlan','mealPlan','channel','date','adult','young','child','infant','consent'].includes(k)))return null;
 if(!tokenValid(b.token)||b.consent!==true||!hotels.has(b.hotel)||!trains.includes(b.train)||!Number.isInteger(b.nights)||b.nights<2||b.nights>8)return null;
 const railId=b.railId??null;if(railId!==null&&rail.get(railId)?.group!==b.train)return null;
 const roomBeds=b.roomBeds??2,rooms=b.rooms??1;if(!Number.isInteger(roomBeds)||roomBeds<2||roomBeds>7||!Number.isInteger(rooms)||rooms<1||rooms>11)return null;
 const counts=['adult','young','child','infant'].map(k=>b[k]);if(counts.some(n=>!Number.isInteger(n)||n<0||n>11)||b.adult<1||counts.reduce((a,n)=>a+n,0)>11)return null;
 const roomPlan=b.roomPlan==null?null:stay.rooms(b.roomPlan,b.adult+b.child);if(b.roomPlan!=null&&!roomPlan)return null;
 const mealPlan=b.mealPlan??'pending',channel=b.channel??'unknown';if(!stay.meals(mealPlan,b.nights)||!Object.hasOwn(stay.channels,channel))return null;
 if(typeof b.date!=='string'||b.date.length>10)return null;
 let date='';if(b.date){const p=calendar.parseDate(b.date);if(!p||calendar.str(p)<calendar.str(today))return null;date=calendar.str(p);}
 return {hotel:b.hotel,train:b.train,railId,nights:b.nights,roomBeds:roomPlan?roomPlan.items[0].beds:roomBeds,rooms:roomPlan?roomPlan.count:rooms,roomPlan:roomPlan?.items??null,mealPlan,channel,date,adult:b.adult,young:b.young,child:b.child,infant:b.infant};
}
function transition(from,to){return typeof from==='string'&&typeof to==='string'&&Object.hasOwn(moves,from)&&moves[from].includes(to);}
function same(a,b){return JSON.stringify(a?.roomPlan??null)===JSON.stringify(b?.roomPlan??null)&&(a?.mealPlan??'pending')===(b?.mealPlan??'pending')&&(a?.channel??'unknown')===(b?.channel??'unknown')&&['hotel','train','railId','nights','roomBeds','rooms','date','adult','young','child','infant'].every(k=>(a?.[k]??({roomBeds:2,rooms:1}[k]))===(b?.[k]??({roomBeds:2,rooms:1}[k])));}
module.exports={tokenValid,idValid,clean,statuses,transition,same};
