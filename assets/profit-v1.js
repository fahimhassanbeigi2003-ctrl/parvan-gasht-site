(function(root){
'use strict';
const fields=['sale','received','refund','outbound','inbound','hotel','other','plannedOutbound','plannedInbound','plannedHotel','plannedOther'];
const actual=['outbound','inbound','hotel','other'],planned=['plannedOutbound','plannedInbound','plannedHotel','plannedOther'];
const money=x=>Number.isSafeInteger(x)&&x>=0&&x<=10000000000;
function clean(b){
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!fields.includes(k)&&k!=='note'))return null;
 const v={};for(const k of fields){const x=b[k];if((actual.includes(k)||planned.includes(k))&&x===null){v[k]=null;continue;}if(!money(x))return null;v[k]=x;}
 if(v.sale===0||v.refund>v.received||v.refund>v.sale||v.received>v.sale)return null;
 if(typeof b.note!=='string'||b.note.length>1500||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(b.note))return null;
 v.note=b.note.trim();return v;
}
function calculate(b){
 const v=clean(b);if(!v)return null;
 const sum=keys=>keys.every(k=>v[k]!==null)?keys.reduce((s,k)=>s+v[k],0):null;
 const cost=sum(actual),budget=sum(planned),net=v.sale-v.refund,netCash=v.received-v.refund;
 const profit=cost===null?null:net-cost,variance=cost===null||budget===null?null:cost-budget;
 const componentVariance=Object.fromEntries(actual.map((k,i)=>[k,v[k]===null||v[planned[i]]===null?null:v[k]-v[planned[i]]]));
 return {netRevenue:net,netReceived:netCash,outstanding:v.sale-v.received,cost,budget,profit,cashAfterCost:cost===null?null:netCash-cost,variance,componentVariance,margin:profit===null||net===0?null:Math.round(profit/net*1000)/10,state:profit===null?'incomplete':profit<0?'loss':profit===0?'break_even':'profit'};
}
const api={fields,actual,planned,clean,calculate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanProfit=api;
})(typeof globalThis!=='undefined'?globalThis:this);
