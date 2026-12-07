'use strict';
const ids=['khalij-zanjan','fadak-rasht','zendegi-rasht','parsi-qazvin','safir-zanjan','ghadir-zanjan','fadak-zanjan'];
const money=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
const time=x=>typeof x==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
const plain=(s,max)=>typeof s==='string'&&s.length<=max&&!/[<>\u0000-\u001f\u007f]/.test(s);
function clean(b){
 if(!b||![1,2].includes(b.version)||!Array.isArray(b.trains)||b.trains.length!==7||!['unknown','one-way','round-trip'].includes(b.priceBasis)||!['unknown','toman','rial'].includes(b.currency))return null;
 const trains=[];
 for(const id of ids){const x=b.trains.find(t=>t?.id===id);if(!x||!money(x.adult)||!money(x.young)||!['out','back','arriveOut','arriveBack'].every(k=>time(x[k]))||!plain(x.name,100))return null;
 trains.push({id,name:x.name,adult:x.adult,young:x.young,out:x.out,back:x.back,arriveOut:x.arriveOut,arriveBack:x.arriveBack});}
 const discounts={};
 for(const k of ['safir','ghadir','fadak','khalij','zendegi','parsi']){const x=b.discounts?.[k];if(x!==null&&!money(x))return null;discounts[k]=x;}
 if(b.infant!==null&&!money(b.infant))return null;
 if(b.busOneWay!==null&&!money(b.busOneWay))return null;
 const compartmentExtra=b.compartmentExtra??null;
 if(compartmentExtra!==null&&!money(compartmentExtra))return null;
 const parsiHalfTicket=b.parsiHalfTicket??false;if(typeof parsiHalfTicket!=='boolean')return null;
 const daily=b.daily??false;if(typeof daily!=='boolean')return null;
 if(!plain(b.notes,2500)||!plain(b.contractNotes,2500))return null;
 return {version:b.version,childFareBasis:'word-young-column',parsiDiscountBasis:'adult-minus-young-ticket-fares',returnFareRequiresConfirmation:true,publicSaleEnabled:false,priceBasis:b.priceBasis,currency:b.currency,trains,discounts,infant:b.infant,busOneWay:b.busOneWay,compartmentExtra,parsiHalfTicket,daily,notes:b.notes,contractNotes:b.contractNotes};
}
// Private estimate: source prices are one-way and return fare must be explicitly supplied.
function estimate(source,b){
 const s=clean(source);
 if(!s||s.priceBasis!=='one-way'||s.currency!=='toman'||!b||!ids.includes(b.train))return null;
 const t=s.trains.find(x=>x.id===b.train);
 if(!money(b.returnFare)||b.returnFare===0||!money(b.packageAdult)||b.packageAdult===0)return null;
 const keys=['adult','young','child','infant','empty'];
 if(keys.some(k=>!Number.isInteger(b[k])||b[k]<0||b[k]>11)||b.adult<1||b.adult+b.young+b.child+b.infant+b.empty>11)return null;
 const round=t.adult+b.returnFare;
 if(b.returnYoungFare!=null&&(!money(b.returnYoungFare)||b.returnYoungFare>b.returnFare))return null;
 const half=b.returnYoungFare==null?null:t.young+b.returnYoungFare;
 const group=b.train.split('-')[0];
 const discount=group==='parsi'?(s.parsiHalfTicket&&half!==null&&half<=round?round-half:null):s.discounts[group];
 const childUnit=discount===null||discount>b.packageAdult?null:b.packageAdult-discount;
 const emptyUnit=s.compartmentExtra===null?null:round+s.compartmentExtra;
 const units={adult:b.packageAdult,young:half,child:childUnit,infant:s.infant,empty:emptyUnit};
 const lines=keys.filter(k=>b[k]>0).map(k=>({key:k,count:b[k],unit:units[k],subtotal:units[k]===null?null:b[k]*units[k]}));
 const knownSubtotal=lines.reduce((n,x)=>n+(x.subtotal??0),0);
 const total=lines.every(x=>x.subtotal!==null)?knownSubtotal:null,deposit=total===null?null:Math.ceil(total*3/10);
 return {round,half,lines,knownSubtotal,total,deposit,remainder:total===null?null:total-deposit,busRound:s.busOneWay===null?null:s.busOneWay*2,rawYoungOneWay:t.young};
}
module.exports={clean,ids,estimate};
