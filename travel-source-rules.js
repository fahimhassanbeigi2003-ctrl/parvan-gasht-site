'use strict';
const ids=['khalij-zanjan','fadak-rasht','zendegi-rasht','parsi-qazvin','safir-zanjan','ghadir-zanjan','fadak-zanjan'];
const money=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
const time=x=>typeof x==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
const plain=(s,max)=>typeof s==='string'&&s.length<=max&&!/[<>\u0000-\u001f\u007f]/.test(s);
function clean(b){
 if(!b||b.version!==1||!Array.isArray(b.trains)||b.trains.length!==7||!['unknown','one-way','round-trip'].includes(b.priceBasis)||!['unknown','toman','rial'].includes(b.currency))return null;
 const trains=[];
 for(const id of ids){const x=b.trains.find(t=>t?.id===id);if(!x||!money(x.adult)||!money(x.young)||!['out','back','arriveOut','arriveBack'].every(k=>time(x[k]))||!plain(x.name,100))return null;
 trains.push({id,name:x.name,adult:x.adult,young:x.young,out:x.out,back:x.back,arriveOut:x.arriveOut,arriveBack:x.arriveBack});}
 const discounts={};
 for(const k of ['safir','ghadir','fadak','khalij','zendegi','parsi']){const x=b.discounts?.[k];if(x!==null&&!money(x))return null;discounts[k]=x;}
 if(b.infant!==null&&!money(b.infant))return null;
 if(b.busOneWay!==null&&!money(b.busOneWay))return null;
 if(!plain(b.notes,2500)||!plain(b.contractNotes,2500))return null;
 return {version:1,priceBasis:b.priceBasis,currency:b.currency,trains,discounts,infant:b.infant,busOneWay:b.busOneWay,notes:b.notes,contractNotes:b.contractNotes};
}
module.exports={clean,ids};
