'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{execFile,execFileSync}=require('node:child_process'),{promisify}=require('node:util'),policy=require('./access-policy'),nav=require('./assets/staff-navigation-v1'),settings=require('./site-settings-rules');
const exec=promisify(execFile);
// Optional CI evidence: exclusively isolated browser fixtures, never production URLs or customer data.
const evidence=process.env.BROWSER_EVIDENCE_DIR?path.resolve(process.env.BROWSER_EVIDENCE_DIR):null;
if(evidence)fs.mkdirSync(evidence,{recursive:true,mode:0o700});
const crypto=require('node:crypto'),archiveId='a'.repeat(64),testKey='ab'.repeat(32);
const record=(kind,row,values,candidate=false)=>({kind,sheet:'آذر 405',row,candidate,cells:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))});
const records=[record('customers',3,{B:'مسافر آزمایشی 123',C:2,D:'1405/09/05',G:1000,H:1000,J:2000,K:8000,L:6000,M:2000,N:4000},true),record('office',3,{A:'اجاره نمونه',B:500,C:'5'}),record('office',4,{A:'جمع',B:500})];
const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',Buffer.from(testKey,'hex'),iv),ct=Buffer.concat([cipher.update(JSON.stringify({version:1,records})),cipher.final(),cipher.getAuthTag()]),encrypted={version:1,iv:iv.toString('base64'),ciphertext:ct.toString('base64')};
const browser=['google-chrome','chromium','chromium-browser','google-chrome-stable'].map(x=>{try{return execFileSync('which',[x],{encoding:'utf8'}).trim();}catch{return '';}}).find(Boolean);
if(!browser){if(process.env.CI)throw Error('Chromium is required in CI');console.log('BROWSER SKIPPED: no Chromium executable available');process.exit(0);}
const id='11111111-1111-4111-8111-111111111111';
const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'};
const owner={id,role:'owner',username:'browser-test'},roles=['owner','sales','accountant','manager','site_manager'];
function injected(role){
 const account={...owner,role},grants=policy.grants[role],items=nav.visible(account,grants);
 const mocks={me:{account,grants},dashboard:{account,grants,realSalesEnabled:false,...(grants.includes('reports.acquisition')?{acquisition:[]}:{}),...(grants.includes('bookings.read')?{inquiries:[]}:{}),...(grants.includes('finance.read')||grants.includes('reports.sales')?{demoFinance:{items:[],total:0,paid:0,remaining:0,payments:[]}}:{})},crm:{mode:'test',items:[]},costs:{items:[],report:{totals:{netRevenue:0,received:0,outstanding:0,completeProfit:0,lossCount:0,incomplete:0},hotels:[]},editable:grants.includes('finance.record')},'office-ledger':{items:[],summary:{income:0,expense:0,net:0,cash:0,bank:0},mode:'test',editable:grants.includes('finance.record')},'payment-pilot':{enabled:false,items:[],mode:'merchant_pilot'},'launch-readiness':{database:true,staffSession:true,bootstrapClosed:true,crmMode:'test',nextpayKeyConfigured:false,paymentEnabled:false,reservationEnabled:false},'accounting-archive':{items:[{id:archiveId,created_at:'2026-12-01T10:00:00Z'}]},'archive-review':{revision:0,payload:null},accounts:{items:[{...account,active:true}]},'site-settings':{draft:settings.defaults,version:id}};
 return '<script>window.__pageErrors=[];addEventListener("error",e=>__pageErrors.push(e.message));addEventListener("unhandledrejection",e=>__pageErrors.push(String(e.reason)));window.__review={revision:0,payload:null};window.__testKey='+JSON.stringify(testKey)+';window.fetch=async (u,o)=>{const k=String(u).split("/api/staff/")[1]?.split("?")[0];const all='+JSON.stringify(mocks)+';let result=all[k];if(k==="accounting-archive"&&String(u).includes("?id="))result={item:'+JSON.stringify(encrypted)+'};if(k==="archive-review"){if(o?.method==="POST"){const b=JSON.parse(o.body);if(b.revision!==__review.revision)return new Response(JSON.stringify({error:"changed"}),{status:409});__review={revision:b.revision+1,payload:b.payload};result={revision:__review.revision};}else result=__review;}return new Response(JSON.stringify(result||{}),{status:result?200:404,headers:{"Content-Type":"application/json"}});};window.confirm=()=>true;</script>'+
 '<script>window.__expected='+JSON.stringify(items.map(x=>({id:x.id,target:x.target||"crmDetail"})))+';window.__role='+JSON.stringify(role)+';</script>';
}
function browserDriver(){
 window.addEventListener('load',async()=>{const wait=()=>new Promise(r=>setTimeout(r,25));try{
 const $=id=>document.getElementById(id);for(let i=0;i<60&&($('workspace').hidden||document.querySelectorAll('.crm-tile').length!==__expected.length);i++)await wait();
 const check=(v,m)=>{if(!v)throw Error(m)};check(!$('workspace').hidden,'workspace hidden');
 for(let i=0;i<60&&__expected.some(x=>x.target!=='crmDetail'&&!$(x.target));i++)await wait();
 check(document.querySelectorAll('.crm-tile').length===__expected.length,'wrong tile count');
 for(const item of __expected){const b=document.querySelector('[data-module="'+item.id+'"]');check(b,'missing '+item.id);b.click();await wait();check($(item.target)&&!$(item.target).hidden,'target '+item.id);if(item.id==='payment')check($(item.target).querySelector('button').disabled,'disabled bank pilot cannot be started');$('crmBack').click();await wait();check(!$('crmHome').hidden,'return '+item.id);}
 if(__expected.some(x=>x.id==='counter')){document.querySelector('[data-module="counter"]').click();await wait();$('crmSample').click();check($('crmName').value.includes('آزمایشی'),'sample');const d=$('crmTravelDate');d.value='14051002';d.dispatchEvent(new Event('input',{bubbles:true}));check(d.value==='۱۴۰۵/۱۰/۰۲','date mask');const p=d.nextElementSibling;check(p&&p.classList.contains('pg-date-picker'),'calendar');p.click();await wait();check(document.querySelector('dialog[open]'),'calendar open');document.querySelector('.pg-calendar-actions button:last-child').click();$('crmBack').click();}

 if(__role==='owner'){
  document.querySelector('[data-module="reconcile"]').click();await wait();$('archiveKey').value=__testKey;$('archiveOpen').click();
  for(let i=0;i<100&&!$('archiveReviewSave');i++)await wait();check($('archiveReviewSave'),'encrypted archive open '+$('archiveStatus').textContent);
  const detail=$('archiveReviewView').querySelector('details');check(detail,'historical balance row');detail.querySelector('input').value='500';detail.querySelector('button').click();$('archiveReviewSave').click();
  for(let i=0;i<100&&window.__review.revision!==1;i++)await wait();check(window.__review.revision===1&&window.__review.payload.ciphertext,'encrypted reconciliation saved');
  for(let i=0;i<50&&$('archiveReviewSave').disabled;i++)await wait();$('archiveKey').value=__testKey;$('archiveOpen').click();for(let i=0;i<100&&$('archiveOpen').disabled;i++)await wait();check($('archiveReviewView').querySelector('details input').value.includes('۵۰۰'),'saved balance reopened');
  document.querySelector('#crmBack').click();document.querySelector('[data-module="historical"]').click();check(!$('archiveAnalytics').hidden,'real report visible');check($('archiveAnalytics').textContent.includes('سود ناخالص تور'),'report populated');$('crmBack').click();
  document.querySelector('[data-module="customers"]').click();await wait();const mother=$('customersPanel').querySelector('[data-mother-panel]');check(mother&&mother.textContent.includes('مسافر آزمایشی 123'),'historical data displayed inside customer module');$('crmBack').click();
  document.querySelector('[data-module="office"]').click();await wait();check($('officePanel').querySelector('[data-mother-panel]').textContent.includes('اجاره نمونه'),'actual source expense inside office module');$('crmBack').click();
  document.querySelector('[data-module="finance"]').click();await wait();check($('costsPanel').querySelector('[data-mother-panel]').textContent.includes('ماهانه'),'funding report inside accounting');$('crmBack').click();
  document.querySelector('[data-module="documents"]').click();await wait();const form=$('archiveDocuments').querySelector('form');check(form,'document form exists');const fields=form.elements;fields.namedItem('type').value='receipt';fields.namedItem('type').dispatchEvent(new Event('change'));fields.namedItem('person').value='مسافر آزمایشی';fields.namedItem('reference').value='PDF-TEST-1';fields.namedItem('details').value='رسید آزمایشی';fields.namedItem('amount').value='500';fields.namedItem('proof').value='رسید نمونه';fields.namedItem('phone').value='09121234567';form.querySelector('input[type=checkbox]').checked=true;form.dispatchEvent(new Event('submit',{cancelable:true}));check($('archiveDocuments').querySelector('.pg-doc-receipt'),'receipt preview');$('crmBack').click();
 
 }

 check(document.documentElement.scrollWidth<=innerWidth+3,'horizontal overflow');
 check(__pageErrors.length===0,'JS errors '+__pageErrors.join(';'));
 document.body.dataset.smoke='passed';document.body.dataset.modules=String(__expected.length);
 }catch(e){document.body.dataset.smoke='failed';document.body.dataset.reason=String(e.message).slice(0,200);}
 });
}
function publicDriver(){window.addEventListener('load',()=>{try{const check=(v,m)=>{if(!v)throw Error(m)};const primary=document.querySelector('.hero-actions a[href="#booking"]');
check(primary&&primary.getBoundingClientRect().bottom<=innerHeight,'visible booking action');
check(document.querySelector('.hero-actions a[href="/services.html"]'),'desk link');
check(getComputedStyle(document.querySelector('.pg-office-links a')).color==='rgb(23, 48, 68)','office link contrast');
check(getComputedStyle(document.querySelector('.hero-side')).backgroundImage.includes('hero-train-v1.webp'),'preloaded hero');
check(document.querySelector('a[href="/portal.html"]'),'portal link');check(document.querySelector('.pg-home-nav'),'home nav');check(!document.querySelector('.header a[href^="tel:028"]'),'no office landline in header');check(document.querySelector('.pg-saturday-banner'),'Saturday banner');check(document.querySelector('.brand img').naturalWidth>0,'logo image');check(document.querySelector('.pg-brand-name strong').textContent.includes('پروان گشت کاسپین'),'brand text');check(!document.querySelector('.header .pg-foreign-strip'),'no phone strip');const tiles=[...document.querySelectorAll('.pg-journey-tile')];check(tiles.length===4&&tiles.every(x=>x.querySelector('.pg-journey-title svg')),'aligned service icons');check(tiles[0].getBoundingClientRect().top===tiles[1].getBoundingClientRect().top,'service grid');const support=document.querySelector('#support-contacts .pv-contact-card:first-child');check(support&&support.querySelector('a[href="tel:09398220939"]')&&support.querySelector('a[href="tel:09397220939"]'),'both support numbers');check(document.querySelectorAll('#support-contacts .pv-contact-card').length===4,'four contact cards');check(document.querySelector('.pg-footer-phones').children.length===5,'footer phone rows');check(document.querySelector('.pg-club-box a[href="/offers.html"]'),'club offers link');check(getComputedStyle(document.querySelector('.pg-brand-name strong')).color==='rgb(17, 42, 62)','dark readable brand');if(innerWidth<701){document.getElementById('menuToggle').click();check(document.getElementById('mainNav').classList.contains('open'),'mobile menu');}const d=document.getElementById('travelDate');d.value='14051002';d.dispatchEvent(new Event('input',{bubbles:true}));check(d.value==='۱۴۰۵/۱۰/۰۲','public date');check(document.documentElement.scrollWidth<=innerWidth+3,'horizontal overflow');document.body.dataset.smoke='passed'}catch(e){document.body.dataset.smoke='failed';document.body.dataset.reason=String(e.message).slice(0,200)}});}
function bookingDriver(){window.addEventListener('load',async()=>{const wait=()=>new Promise(r=>setTimeout(r,25));try{const $=id=>document.getElementById(id);const check=(v,m)=>{if(!v)throw Error(m)};for(let i=0;i<80&&$('onlineInquiry').hidden;i++)await wait();check(!$('onlineInquiry').hidden,'registration enabled');
if(new URLSearchParams(location.search).get('hotel')==='رز طلایی'){const chosen=$('hotels').querySelector('input[name=h]:checked');check(chosen?.closest('label')?.querySelector('.nm')?.textContent==='رز طلایی','Raz Talaei preselected');check(!chosen.closest('label').querySelector('img[src*="gohar"]'),'no unrelated hotel photo');}
const original = $('railExact').value;
check($('railChoices').children.length === ParvanRail.rows.length, 'all routes');
$('railOrigin').value = 'رشت';
$('railOrigin').dispatchEvent(new Event('change'));
check($('railChoices').children.length === 2, 'origin filter');
$('railGuide').open = true;
$('railChoices').querySelector('[data-rail="zendegi-rasht"]').click();
check($('railExact').value === 'zendegi-rasht' && $('railTimes').textContent.includes('رشت'), 'specific route');
$('railOrigin').value = '';
$('railOrigin').dispatchEvent(new Event('change'));
$('railChoices').querySelector('[data-rail="'+original+'"]').click();
check($('passengerRegistration').querySelector('[data-key="phone"]'),'phone');check($('passengerRegistration').querySelector('[data-key="city"]'),'city');check($('passengerRegistration').querySelector('[data-key="station"]'),'station');check($('passengerRegistration').querySelector('input[type="checkbox"]')&&!$('passengerRegistration').querySelector('input[type="checkbox"]').checked,'optional birthday consent unchecked');const n=$('passengerRegistration').querySelectorAll('fieldset').length;check(n>0,'passenger cards');$('plus').click();check($('passengerRegistration').querySelectorAll('fieldset').length===n+1,'dynamic passenger card');check($('passengerRegistration').querySelectorAll('[data-key="nationalId"]').length===n+1,'national IDs');check(document.documentElement.scrollWidth<=innerWidth+3,'horizontal overflow');document.body.dataset.smoke='passed';}catch(e){document.body.dataset.smoke='failed';document.body.dataset.reason=String(e.message).slice(0,200);}});}

const wrap=f=>'<script>('+f.toString()+')()</script>';

function pdfFixture(kind){
 const base={id:'11111111-1111-4111-8111-111111111111',type:kind,person:'مسافر نمونه برای آزمون چاپ',phone:'09121234567',reference:'PDF-TEST-12345',issued:'1404/09/05',details:'شرح نمونه جهت آزمون چاپ فارسی',destination:'مشهد',source:'TEST-ONLY',amount:7400000,proof:'رسید نمونه',terms:kind==='contract'?'ماده ۱ — شرایط نمونه صرفاً جهت آزمون چاپ':'',method:'bank',confirmed:true,paymentDate:'1404/09/04',hotel:'هتل نمونه',arrival:'1404/09/10',departure:'1404/09/12',guests:2,rooms:'دو تخته',meal:'صبحانه'};
 return '<!doctype html><html lang="fa" dir="rtl" class="control-page"><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/brand-v4.css"><link rel="stylesheet" href="/assets/parvan-experience-v1.css"></head><body class="pg-export-printing"><div id="pgPrintSheet"></div><script src="/assets/inquiry-v2.js"></script><script src="/assets/operations-documents-v1.js"></script><script src="/assets/mother-system-v1.js"></script><script src="/assets/operations-documents-ui-v1.js"></script><script>const d=ParvanDocuments.document('+JSON.stringify(base)+');if(!d)throw Error("fixture");document.getElementById("pgPrintSheet").append(ParvanOpsUI.docSheet(d));</script></body></html>';
}

const {PGlite}=require('@electric-sql/pglite');
const db=new PGlite();
const pool={async connect(){return this},release(){},async query(sql,args){
 const result=await db.query(sql,args);
 return {...result,rowCount:result.affectedRows};
}};
Object.assign(process.env,{CRM_MODE:'live',CRM_DATA_KEY:testKey,PASSENGER_REGISTRATION:'enabled',INQUIRY_MODE:'pilot'});
const server=http.createServer((req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),rel=u.pathname==='/'?'index.html':u.pathname.slice(1);
 if(u.pathname==='/__pdf-test'&&['receipt','voucher','contract'].includes(u.searchParams.get('kind'))){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(pdfFixture(u.searchParams.get('kind')));}
 if(['/api/inquiries/account','/api/inquiries/service','/api/inquiries/track'].includes(u.pathname)){
  req.headers.origin='https://parvangashtcaspian.ir';
  return require('./live-inquiry-route').handle(req,res,u,pool,(r,status,item)=>{
   r.writeHead(status,{'Content-Type':'application/json'});r.end(JSON.stringify(item));
  });
 }
 if(u.pathname==='/api/inquiries/availability'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({enabled:true,identityRequired:true}));}
 if(u.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'});return res.end('{}');}
 let f=path.join(process.cwd(),rel);if(rel.startsWith('fonts/'))f=path.join(process.cwd(),'node_modules','@fontsource-variable','vazirmatn','files',path.basename(rel).replace('.woff2','-wght-normal.woff2'));
 if(!f.startsWith(process.cwd()+path.sep)||!type[path.extname(f)]||!fs.existsSync(f)){res.writeHead(404);return res.end();}
 let bytes=fs.readFileSync(f);if(rel==='staff.html'){const role=u.searchParams.get('role')||'owner';bytes=Buffer.from(bytes.toString().replace('<head>','<head>'+injected(role)).replace('</body>',wrap(browserDriver)+'</body>'));}else if(rel==='index.html'){bytes=Buffer.from(bytes.toString().replace('</body>',wrap(publicDriver)+'</body>'));}else if(rel==='booking.html'){bytes=Buffer.from(bytes.toString().replace('</body>',wrap(bookingDriver)+'</body>'));}
 res.writeHead(200,{'Content-Type':type[path.extname(f)]});res.end(bytes);
 }catch{res.writeHead(500);res.end();}});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const chrome=await require('playwright-core').chromium.launch({executablePath:browser});
 async function localPage(url,size='1280,900'){
  const [width,height]=size.split(',').map(Number);
  const page=await chrome.newPage({viewport:{width,height}});
  await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  page.on('pageerror',err=>console.error(url,err.message));
  await page.goto(base+url);
  return page;
 }
 try{for(const [url,size] of [['/','1280,900'],['/','390,844'],['/booking.html','390,844'],['/booking.html','1280,900'],['/booking.html?hotel='+encodeURIComponent('رز طلایی'),'390,844'],...roles.map(r=>['/staff.html?role='+r,r==='owner'?'1280,900':'390,844'])]){
 const page=await localPage(url,size);
 await page.waitForSelector('body[data-smoke]',{state:'attached',timeout:15000});
 const state=await page.locator('body').evaluate(el=>({...el.dataset}));
 assert.equal(state.smoke,'passed',url+' '+size+' '+JSON.stringify(state));
 console.log('Browser smoke:',url,size,state.modules||'home');
 if(evidence){const label=url==='/'?'home':url.includes('hotel=')?'booking-raz-talaei':url.includes('role=')?'staff-'+new URL(url,base).searchParams.get('role'):'booking';await page.screenshot({path:path.join(evidence,label+'-'+size.split(',')[0]+'.png'),animations:'disabled'});}
 await page.close();
 }
 const desk=require('./service-desk');
 const cfg=require('./inquiry-passengers').config();
 const day=require('./passenger-rules');
 const date=day.str(day.jalali(new Date(Date.now()+86400000*10)));
 {
  const inbox=require('./passenger-inbox'),live=require('./live-inquiries');
  await live.init(pool);
  const credentials={username:'testclient',password:crypto.randomBytes(20).toString('hex')};
  const user=await inbox.authenticate(pool,credentials,true);
  const trip={hotel:'مرتضوی',date,adult:1,child:0,young:0,infant:0,train:'raja',nights:2};
  const {item}=await live.create(pool,crypto.randomBytes(32).toString('hex'),trip,null,cfg,user);
  const id=item.reference;
  await live.update(pool,{id,from:'new',to:'reviewing',revision:1});
  await live.update(pool,{id,from:'reviewing',to:'reviewed',revision:2});
  const approve={id,amount:36000000,revision:3};
  assert(await inbox.publish(pool,cfg,owner,approve));
  const pdf=Buffer.from('%PDF-1.4\n%%EOF').toString('base64');
  assert(await inbox.publish(pool,cfg,owner,{...approve,revision:4,pdf}));
  const page=await localPage('/passenger.html','390,844');
  await page.fill('#loginName',credentials.username);
  await page.fill('#loginPass',credentials.password);
  await page.click('#inboxLogin button');
  await page.waitForSelector('#myTrips button');
  assert.match(await page.innerText('#myTrips'),/بلیت صادر شد/);
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByText('دانلود بلیت PDF',{exact:true}).click()]);
  assert.equal(fs.readFileSync(await file.path()).toString('base64'),pdf);
  await page.click('#exitTrips');assert.equal(await page.innerText('#myTrips'),'');
  await page.close();console.log('Mobile passenger account, PDF download and logout passed');
 }
 for(const kind of ['foreign','domestic','air','rail']){
  const page=await localPage('/services.html?kind='+kind,'390,844');
  page.setDefaultTimeout(7000);
  assert.equal(await page.inputValue('[name=kind]:checked'),kind);
  for(const [key,value] of Object.entries({origin:'قزوین',destination:'وان',mobile:'09000000001',date}))
   await page.fill('[name='+key+']',value);
  await page.check('[name=consent]');
  await page.click('#send');
  await page.waitForSelector('#success');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const token=await page.inputValue('#code');
  const [item]=await desk.list(pool,cfg);
  assert.equal(item.mobile,'09000000001');
  assert.equal(item.destination,'وان');
  const change={id:item.id,revision:item.revision,from:'new',to:'reviewing'};
  assert.ok(await desk.review(pool,change,'test'));
  assert.ok(!await desk.review(pool,change,'test'));
  await page.goto(base+'/passenger.html');
  await page.fill('#code',token);
  await page.click('#submit');
  await page.waitForSelector('#result');
  assert.ok((await page.textContent('#ref')).includes(item.id));
  assert.equal(await page.isVisible('#cancelRequest'),false);
  await page.close();
  console.log('Desk request and tracking:',kind);
 }
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pg-pdf-'));try{for(const kind of ['receipt','voucher','contract']){const file=path.join(dir,kind+'.pdf');const page=await localPage('/__pdf-test?kind='+kind);
 await page.evaluate(()=>document.fonts.ready);
 await page.pdf({path:file,preferCSSPageSize:true,printBackground:true});
 // Print-only documents are inspected from the actual PDF, not the blank screen-media preview.
 if(evidence)fs.copyFileSync(file,path.join(evidence,kind+'-synthetic.pdf'));
 await page.close();
 const bytes=fs.readFileSync(file);assert.ok(bytes.subarray(0,5).toString()==='%PDF-'&&bytes.length>10000,kind+' PDF missing');const pages=(bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;assert.equal(pages,1,kind+' sample page count');console.log('PDF browser export:',kind,pages+' page',bytes.length+' bytes');}}finally{fs.rmSync(dir,{recursive:true,force:true});}
 }finally{await db.close();await chrome.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
