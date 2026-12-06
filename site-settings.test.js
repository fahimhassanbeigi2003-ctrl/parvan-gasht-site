'use strict';
const assert=require('node:assert/strict'),r=require('./site-settings-rules');
const v={...r.defaults,mobile:'09120000000',landline:'02830000000',address:'آدرس جدید & دفتر',heroTitle:'سفر تازه',seoTitle:'عنوان جدید'};
assert.ok(r.clean(v));
assert.equal(r.clean({...v,mobile:'javascript:123'}),null);
assert.equal(r.clean({...v,instagram:'../../other'}),null);
assert.equal(r.clean({...v,heroTitle:'<script>'}),null);
assert.equal(r.clean({...v,seoDescription:'x'.repeat(241)}),null);
assert.equal(r.render('<a href="tel:09128827008">۰۹۱۲۸۸۲۷۰۰۸</a>','tour-kish.html',v),'<a href="tel:09120000000">۰۹۱۲۰۰۰۰۰۰۰</a>');
assert.equal(r.render(r.defaults.address,'about.html',v),'آدرس جدید &amp; دفتر');
assert.equal(r.render('<h1>سفر مشهد را<br><span>با خیال آسوده</span> برنامه‌ریزی کنید</h1>','index.html',v),'<h1>سفر تازه<br><span>با خیال آسوده</span> برنامه‌ریزی کنید</h1>');
assert.equal(r.render('<title>'+r.defaults.seoTitle+'</title>','index.html',v),'<title>عنوان جدید</title>');
assert.equal(r.render('tel:09128827008','index.html',null),'tel:09128827008');
assert.ok(r.render('<script type="application/ld+json">{"@type":"TravelAgency","address":{}}</script>','index.html',v).includes('+989397220939'));

assert.equal(r.clean({...r.defaults,heroImageSlot:'7'}),null);
assert.equal(r.clean(r.defaults).heroImageSlot,'0');
assert.equal(r.clean(Object.fromEntries(Object.entries(r.defaults).filter(([k])=>k!=='heroImageSlot'))).heroImageSlot,'0');
const chosen={...r.defaults,heroImageSlot:'2'},photo={slot:2,version:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'};
assert.ok(r.render('<section class="hero" data-hero-art="default">','index.html',chosen,photo).includes('/api/gallery-image?slot=2&amp;v='));
assert.ok(r.render('<section class="hero" data-hero-art="default">','index.html',chosen,{...photo,slot:3}).includes('data-hero-art="default"'));
assert.ok(r.render('<section class="hero" data-hero-art="default">','index.html',chosen,{...photo,version:'x\'bad'}).includes('data-hero-art="default"'));

assert.equal(r.clean({...r.defaults,support:'bad'}),null);assert.equal(r.clean({...r.defaults,officePhone:'bad'}),null);assert.equal(r.clean(r.defaults).support,'09397220939');assert.equal(r.render('<a href="tel:09397220939">۰۹۳۹۷۲۲۰۹۳۹</a>','booking.html',{...r.defaults,support:'09120000000'}),'<a href="tel:09120000000">۰۹۱۲۰۰۰۰۰۰۰</a>');
assert.equal(r.clean(r.defaults).officeMapUrl,"https://maps.app.goo.gl/P3yqzJNJRQ9fiNAE9?g_st=ic");
assert.equal(r.clean({...r.defaults,officeMapUrl:'javascript:alert(1)'}),null);
assert.equal(r.clean({...r.defaults,officeMapUrl:'https://maps.app.goo.gl.evil.example/abc123'}),null);
assert.equal(r.clean(Object.fromEntries(Object.entries(r.defaults).filter(([k])=>k!=='officeMapUrl'))).officeMapUrl,"https://maps.app.goo.gl/P3yqzJNJRQ9fiNAE9?g_st=ic");
assert.equal(r.render('<a href="https://maps.app.goo.gl/P3yqzJNJRQ9fiNAE9?g_st=ic" data-office-map="true">نقشه</a>','about.html',{...r.defaults,officeMapUrl:'https://maps.app.goo.gl/Example123'}),'<a href="https://maps.app.goo.gl/Example123" data-office-map="true">نقشه</a>');
