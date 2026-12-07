(function(root){
'use strict';
const rows=[
 ['khalij-zanjan','raja','خلیج فارس','زنجان','رجا',4,3,'14:30','15:28','13:30','14:30'],
 ['fadak-rasht','fadaak','فطرس','رشت','فدک',4,5,'19:00','20:12','20:20','21:20'],
 ['zendegi-rasht','fadaak','زندگی','رشت','رجا',4,5,'19:00','20:12','20:20','21:20'],
 ['parsi-qazvin','six','پارسی','قزوین','مهتاب سیر جم',6,3,'13:20','14:20','10:00','11:00'],
 ['safir-zanjan','six','سفیر','زنجان','بن ریل آسیا',6,3,'21:30','22:36','17:30','18:30'],
 ['ghadir-zanjan','ghadir','غدیر','زنجان','ریل ترابر آسیا',4,4,'14:30','15:28','13:30','14:30'],
 ['fadak-zanjan','fadaak','فطرس','زنجان','فدک',4,5,'14:55','15:55','18:30','19:30']
].map(([id,group,name,origin,company,beds,stars,presentOut,departOut,presentBack,departBack])=>Object.freeze({id,group,name,origin,destination:'مشهد',company,beds,stars,presentOut,departOut,presentBack,departBack,arrivalOut:null,arrivalBack:null}));
Object.freeze(rows);
const get=id=>rows.find(x=>x.id===id)||null;
const options=group=>rows.filter(x=>x.group===group);
const label=x=>x.name+' '+x.origin+' — '+x.company;
const api=Object.freeze({rows,get,options,label});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanRail=api;
})(typeof globalThis!=='undefined'?globalThis:this);
