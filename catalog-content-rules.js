'use strict';
const defaults=Object.freeze({"hotel:mortazavi":{"name":"مرتضوی","kind":"apartment","address":"امام رضای ۸","walk":12,"meal":"انتخابی","features":"","imageSlot":"0"},"hotel:madinat-al-nour":{"name":"مدینه النور","kind":"apartment","address":"امام رضا ۵","walk":6,"meal":"انتخابی","features":"","imageSlot":"0"},"hotel:zanbagh":{"name":"زنبق","kind":"apartment","address":"سرشور ۱۲","walk":2,"meal":"انتخابی","features":"","imageSlot":"0"},"hotel:marine":{"name":"مارین","kind":"apartment","address":"امام رضای ۵","walk":10,"meal":"انتخابی","features":"","imageSlot":"0"},"hotel:paytakht":{"name":"پایتخت","kind":"apartment","address":"امام رضای ۱","walk":3,"meal":"انتخابی","features":"","imageSlot":"0"},"hotel:meybod":{"name":"میبد","kind":"2","address":"خیابان شیرازی","walk":7,"meal":"انتخابی","features":"","imageSlot":"0"},"hotel:gohar":{"name":"روز طلایی","kind":"1","address":"ضلع جنوبی بازار رضا","walk":3,"meal":"انتخابی","features":"","imageSlot":"0"},"hotel:monji":{"name":"منجی","kind":"3","address":"جنوب بازار رضا","walk":3,"meal":"انتخابی","features":"","imageSlot":"0"},"hotel:noor":{"name":"نور","kind":"3","address":"میدان بیت‌المقدس","walk":5,"meal":"بوفه","features":"","imageSlot":"0"},"hotel:hayat-sharq":{"name":"حیات شرق","kind":"apartment3","address":"نواب صفوی ۱۰","walk":12,"meal":"بوفه","features":"","imageSlot":"0"},"hotel:kiana":{"name":"کیانا","kind":"4","address":"امام رضا ۲","walk":4,"meal":"بوفه","features":"","imageSlot":"0"},"tour:mashhad":{"name":"تور مشهد","description":"برای سفر زیارتی مشهد از قزوین، هتل و نوع قطار را مقایسه کنید و مدت اقامت را انتخاب کنید.","imageSlot":"0"},"tour:kish":{"name":"تور کیش","description":"برای سفر به کیش، تاریخ مدنظر، تعداد مسافران و سطح اقامت موردنظر خود را به کارشناسان آژانس اعلام کنید.","imageSlot":"0"},"tour:van":{"name":"تور وان","description":"برای برنامه‌ریزی تور وان، تاریخ سفر، تعداد نفرات و نوع حمل‌ونقل دلخواه را با آژانس هماهنگ کنید.","imageSlot":"0"},"tour:istanbul":{"name":"تور استانبول","description":"برای استعلام سفر استانبول، تاریخ رفت و برگشت، هتل دلخواه و بودجه سفرتان را مشخص کنید.","imageSlot":"0"},"tour:armenia":{"name":"تور ارمنستان","description":"برای استعلام تور ارمنستان، ترجیح خود درباره مسیر، مدت اقامت و خدمات سفر را به کارشناسان اعلام کنید.","imageSlot":"0"},"tour:kusadasi":{"name":"تور کوش‌آداسی","description":"برای انتخاب تور کوش‌آداسی، تاریخ سفر، تعداد شب و نوع هتل موردنظرتان را مشخص کنید تا گزینه‌ها بررسی شوند.","imageSlot":"0"}});
const kinds=Object.freeze({"1":["هتل ۱ ستاره","1"],"2":["هتل ۲ ستاره","2"],"3":["هتل ۳ ستاره","3"],"4":["هتل ۴ ستاره","4"],"5":["هتل ۵ ستاره","5"],"apartment":["هتل‌آپارتمان","apartment"],"apartment3":["هتل‌آپارتمان ۳ ستاره","3"]});
const meals=['انتخابی','بوفه','بدون غذا','صبحانه','نیازمند استعلام'];
function plain(x,max,optional=false){if(typeof x!=='string')return null;const t=x.trim();return (optional||t.length>0)&&t.length<=max&&!/[<>\u0000-\u001f\u007f]/.test(t)?t:null;}
function clean(key,v){
 if(!Object.hasOwn(defaults,key)||!v||typeof v!=='object'||Array.isArray(v))return null;
 const imageSlot=v.imageSlot??'0';if(typeof imageSlot!=='string'||!/^(?:[0-6]|none)$/.test(imageSlot))return null;
 const name=defaults[key].name;
 if(key.startsWith('tour:')){const description=plain(v.description,240);return description!==null?{name,description,imageSlot:imageSlot==='none'?'0':imageSlot}:null;}
 const address=plain(v.address,140),features=plain(v.features??'',180,true);
 if(!Object.hasOwn(kinds,v.kind)||address===null||features===null||!meals.includes(v.meal)||!Number.isInteger(v.walk)||v.walk<0||v.walk>180)return null;
 return {name,kind:v.kind,address,walk:v.walk,meal:v.meal,features,imageSlot};
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}
const json=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
function photo(slot,images){if(!/^[1-6]$/.test(slot))return null;const x=images.find(x=>String(x.slot)===slot&&/^[a-f0-9-]{36}$/.test(x.version||''));return x?'/api/gallery-image?slot='+slot+'&v='+x.version:null;}
const hotelSlots=Object.freeze({"مرتضوی":7,"مدینه النور":8,"زنبق":9,"مارین":10,"پایتخت":11,"میبد":12,"منجی":14,"نور":15,"حیات شرق":16,"کیانا":17});
function ownPhoto(name,images){const slot=hotelSlots[name];const x=images.find(x=>x.slot===slot&&/^[a-f0-9-]{36}$/.test(x.version||''));return x?'/api/gallery-image?slot='+slot+'&v='+x.version:null;}
function render(html,page,published,images=[]){
 const map={};for(const [k,v] of Object.entries(published||{})){const item=clean(k,v);if(item)map[k]=item;}
 const byName=Object.fromEntries(Object.entries(map).filter(([k])=>k.startsWith('hotel:')).map(([,v])=>[v.name,v]));
 if(page==='index.html'){
  html=html.replace(/const hotels = (\[[^\n]+\]);/,(all,literal)=>'const hotels = '+json(JSON.parse(literal).map(h=>{const v=byName[h.name];const own=ownPhoto(h.name,images);if(!v)return own?{...h,image:own,source:null}:h;const src=photo(v.imageSlot,images)||own;return {...h,kind:kinds[v.kind][0],type:kinds[v.kind][1],address:v.address,walk:v.walk,meal:v.meal,features:v.features,image:v.imageSlot==='none'?null:src||h.image,source:src||v.imageSlot==='none'?null:h.source};}))+';');
 }
 if(page==='booking.html'){
  html=html.replace(/var HOTELS\s*=\s*(\[[^\n]+\]);/,(all,literal)=>'var HOTELS='+json(JSON.parse(literal).map(h=>{const v=byName[h[0]];if(!v)return h;const b=h.slice();b[1]=kinds[v.kind][0];b[2]=v.meal;b[3]=v.address;b[4]=v.walk;b[7]=v.features;return b;}))+';');
  html=html.replace(/var HOTEL_PHOTOS=(\{[^\n]*\});/,(all,literal)=>{const pics=JSON.parse(literal);for(const name of Object.keys(hotelSlots)){const src=ownPhoto(name,images);if(src)pics[name]={src,source:null};}for(const v of Object.values(byName)){const src=photo(v.imageSlot,images)||ownPhoto(v.name,images);if(v.imageSlot==='none')delete pics[v.name];else if(src)pics[v.name]={src,source:null};}return 'var HOTEL_PHOTOS='+json(pics)+';';});
 }
 for(const [key,v] of Object.entries(map)){
  if(!key.startsWith('tour:'))continue;
  const slug=key.slice(5),base=defaults[key].description;
  if(page!=='index.html'&&page!=='tour-'+slug+'.html')continue;
  html=html.replaceAll('<p>'+base+'</p>',()=>'<p>'+esc(v.description)+'</p>');
  if(page==='tour-'+slug+'.html')html=html.replace(/(<meta (?:name|property)="(?:description|og:description)" content=")([^"]*)(")/g,(a,b,c,e)=>b+esc(v.description+' پروان گشت کاسپین، آژانس مسافرتی قزوین.')+e);
  const src=photo(v.imageSlot,images);if(src){html=html.replaceAll('data-scene="'+slug+'"','data-scene="'+slug+'" style="--pv-scene:url(\''+esc(src)+'\')"');if(page==='tour-'+slug+'.html')html=html.replace('تصویرسازی گرافیکی مقصد؛ عکس واقعی نیست.','تصویر معرفی منتشرشده توسط آژانس؛ جزئیات نیازمند استعلام است.');else html=html.replace('تصاویر مقصدها تصویرسازی گرافیکی هستند، نه عکس واقعی.','تصاویر مقصدها شامل تصویرسازی گرافیکی و تصاویر معرفی منتشرشده آژانس هستند.');}
 }
 return html;
}
module.exports={defaults,kinds,meals,clean,render};
