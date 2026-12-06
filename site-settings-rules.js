'use strict';
const defaults=Object.freeze({"heroImageSlot":"0","landline":"02833355672","mobile":"09128827008","address":"قزوین، بلوار مدرس، نرسیده به سینما بهمن، نبش بن‌بست فلق","hours":"شنبه تا پنج‌شنبه، ۱۰ تا ۱۹","instagram":"parvan_gasht_caspian","heroTitle":"سفر مشهد را","heroHighlight":"با خیال آسوده","heroEnd":"برنامه‌ریزی کنید","heroDescription":"هتل و قطار را کنار هم مقایسه کنید، مدت اقامت ۲ یا ۴ شب را انتخاب کنید و درخواستتان را برای بررسی ظرفیت و اعلام نرخ نهایی به کارشناسان پروان گشت بفرستید.","seoTitle":"پروان گشت کاسپین | رزرو تور مشهد، هتل و قطار","seoDescription":"آژانس مسافرتی پروان گشت کاسپین در قزوین؛ استعلام تور مشهد، کیش، وان، استانبول، ارمنستان و کوش‌آداسی، مقایسه هتل و قطار و مشاوره سفر.","servicesTitle":"از بلیت تا اقامت، کنار شما هستیم","servicesDescription":"خدمات موردنیاز سفرهای زیارتی، تفریحی، کاری و خانوادگی را از یک دفتر پیگیری کنید.","aboutDescription":"دفتر خدمات مسافرتی در قزوین؛ همراه شما برای برنامه‌ریزی سفرهای زیارتی و گردشگری."});
const limits=Object.freeze({"address":180,"hours":80,"heroTitle":55,"heroHighlight":45,"heroEnd":45,"heroDescription":280,"seoTitle":100,"seoDescription":240,"servicesTitle":100,"servicesDescription":240,"aboutDescription":240});
function clean(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const output={};
 for(const [key,max] of Object.entries(limits)){
  const s=input[key];if(typeof s!=='string'||!s.trim()||s.trim().length>max||/[<>\u0000-\u001f\u007f]/.test(s))return null;
  output[key]=s.trim();
 }
 for(const [key,re] of [['landline',/^0[1-8]\d{9}$/],['mobile',/^09\d{9}$/],['instagram',/^[A-Za-z0-9._]{1,30}$/]]){
  if(typeof input[key]!=='string'||!re.test(input[key].trim()))return null;output[key]=input[key].trim();
 }
 const slot=input.heroImageSlot===undefined?'0':input.heroImageSlot;
 if(typeof slot!=='string'||!(/^[0-6]$/).test(slot))return null;
 output.heroImageSlot=slot;
 return output;
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}
const fa=s=>String(s).replace(/\d/g,x=>'۰۱۲۳۴۵۶۷۸۹'[+x]);
function render(html,page,value,heroImage=null){
 const v=clean(value);if(!v)return html;
 // Single-pass replacement, so a new value can never trigger a second replacement.
 const pairs=new Map([
 ['tel:'+defaults.landline,'tel:'+v.landline],['tel:'+defaults.mobile,'tel:'+v.mobile],
 ['۰۲۸-۳۳۳۵۵۶۷۲',fa(v.landline.slice(0,3)+'-'+v.landline.slice(3))],
 ['۰۹۱۲۸۸۲۷۰۰۸',fa(v.mobile)],
 ['قزوین · بلوار مدرس · نبش بن‌بست فلق',escapeHtml(v.address)],
 [defaults.address,escapeHtml(v.address)],
 ['بلوار مدرس، نرسیده به سینما بهمن، نبش بن‌بست فلق',escapeHtml(v.address)],
 [defaults.hours,escapeHtml(v.hours)],
 ['https://instagram.com/'+defaults.instagram,'https://instagram.com/'+v.instagram],
 ['@'+defaults.instagram,'@'+v.instagram]
 ]);
 // These plain strings are only replaced inside the known HTML elements, not arbitrary scripts.
 if(page==='index.html'){
  if(heroImage&&v.heroImageSlot!=='0'&&String(heroImage.slot)===v.heroImageSlot&&/^[a-f0-9-]{36}$/.test(heroImage.version||'')){
   const src='/api/gallery-image?slot='+v.heroImageSlot+'&v='+heroImage.version;
   html=html.replace('data-hero-art="default"','data-hero-art="gallery" style="--hero-art:url(\''+escapeHtml(src)+'\')"');
  }
  pairs.set('<h1>سفر مشهد را<br><span>با خیال آسوده</span> برنامه‌ریزی کنید</h1>','<h1>'+escapeHtml(v.heroTitle)+'<br><span>'+escapeHtml(v.heroHighlight)+'</span> '+escapeHtml(v.heroEnd)+'</h1>');
  for(const key of ['heroDescription','servicesDescription'])pairs.set('<p>'+defaults[key]+'</p>','<p>'+escapeHtml(v[key])+'</p>');
  pairs.set('<h2>'+defaults.servicesTitle+'</h2>','<h2>'+escapeHtml(v.servicesTitle)+'</h2>');
  pairs.set('<title>'+defaults.seoTitle+'</title>','<title>'+escapeHtml(v.seoTitle)+'</title>');
  pairs.set('<meta name="description" content="'+defaults.seoDescription+'">','<meta name="description" content="'+escapeHtml(v.seoDescription)+'">');
  pairs.set('<meta property="og:title" content="پروان گشت کاسپین | تور مشهد از قزوین">','<meta property="og:title" content="'+escapeHtml(v.seoTitle)+'">');
  pairs.set('<meta property="og:description" content="مقایسه هتل‌ها و قطارها، انتخاب اقامت و استعلام تور مشهد از قزوین.">','<meta property="og:description" content="'+escapeHtml(v.seoDescription)+'">');
  html=html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (all,start,json,end)=>{try{const data=JSON.parse(json);if(data['@type']!=='TravelAgency')return all;data.telephone='+98'+v.mobile.slice(1);data.address.streetAddress=v.address;return start+JSON.stringify(data).replace(/</g,'\\u003c')+end}catch{return all}});
 }
 if(page==='about.html')pairs.set('<p>'+defaults.aboutDescription+'</p>','<p>'+escapeHtml(v.aboutDescription)+'</p>');
 const pattern=new RegExp([...pairs.keys()].sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&')).join('|'),'g');
 return html.replace(pattern,x=>pairs.get(x));
}
module.exports={defaults,limits,clean,render};
