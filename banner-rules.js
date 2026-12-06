'use strict';
const destinations=Object.freeze({mashhad:'مشهد',kish:'کیش',van:'وان',istanbul:'استانبول',armenia:'ارمنستان',kusadasi:'کوش‌آداسی'});
const defaults=[{destination:'mashhad',title:'سفر به مشهد',subtitle:'هتل و قطار دلخواهتان را برای استعلام انتخاب کنید.',tag:'زیارتی و خانوادگی',theme:'gold',art:'train'},{destination:'kish',title:'سفر به کیش',subtitle:'تاریخ و اقامت دلخواهتان را برای استعلام اعلام کنید.',tag:'تفریح و استراحت',theme:'sea',art:'illustration'},{destination:'istanbul',title:'سفر به استانبول',subtitle:'برای بررسی پرواز و هتل با کارشناسان آژانس تماس بگیرید.',tag:'گردش و خرید',theme:'gold',art:'illustration'}];
function plain(v,max){return typeof v==='string'&&v.trim().length>0&&v.trim().length<=max&&!/[<>\u0000-\u001f\u007f]/.test(v)?v.trim():null;}
function clean(slides){
 if(!Array.isArray(slides)||slides.length<1||slides.length>3)return null;
 const result=[];
 for(const s of slides){
 if(!s||!Object.hasOwn(destinations,s.destination)||!['gold','sea','sunset'].includes(s.theme)||!['illustration','train'].includes(s.art)||(s.art==='train'&&s.destination!=='mashhad'))return null;
 const title=plain(s.title,70),subtitle=plain(s.subtitle,180),tag=plain(s.tag,36);
 if(!title||!subtitle||!tag)return null;
 result.push({destination:s.destination,title,subtitle,tag,theme:s.theme,art:s.art});
 }
 return result;
}
module.exports={destinations,defaults,clean};
