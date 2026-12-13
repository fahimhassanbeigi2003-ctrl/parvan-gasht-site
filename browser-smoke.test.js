'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{execFile,execFileSync}=require('node:child_process'),{promisify}=require('node:util'),policy=require('./access-policy'),nav=require('./assets/staff-navigation-v1'),settings=require('./site-settings-rules');
const exec=promisify(execFile);
const crypto=require('node:crypto'),archiveId='a'.repeat(64),testKey='ab'.repeat(32);
const record=(kind,row,values,candidate=false)=>({kind,sheet:'آذر 405',row,candidate,cells:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))});
const records=[record('customers',3,{B:'مسافر آزمایشی 123',C:2,D:'1405/09/05',G:1000,H:1000,J:2000,K:8000,L:6000,M:2000,N:4000},true),record('office',3,{A:'اجاره نمونه',B:500,C:'5'}),record('office',4,{A:'جمع',B:500})];
const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',Buffer.from(testKey,'hex'),iv),ct=Buffer.concat([cipher.update(JSON.stringify({version:1,records})),cipher.final(),cipher.getAuthTag()]),encrypted={version:1,iv:iv.toString('base64'),ciphertext:ct.toString('base64')};
const browser=['google-chrome','chromium','chromium-browser','google-chrome-stable'].map(x=>{try{return execFileSync('which',[x],{encoding:'utf8'}).trim();}catch{return '';}}).find(Boolean);
if(!browser){console.log('BROWSER SKIPPED: no Chromium executable available');process.exit(0);}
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
 }

 check(document.documentElement.scrollWidth<=innerWidth+3,'horizontal overflow');
 check(__pageErrors.length===0,'JS errors '+__pageErrors.join(';'));
 document.body.dataset.smoke='passed';document.body.dataset.modules=String(__expected.length);
 }catch(e){document.body.dataset.smoke='failed';document.body.dataset.reason=String(e.message).slice(0,200);}
 });
}
function publicDriver(){window.addEventListener('load',()=>{try{const check=(v,m)=>{if(!v)throw Error(m)};check(document.querySelector('a[href="/portal.html"]'),'portal link');check(document.querySelector('.pg-home-nav'),'home nav');check(document.querySelector('.pg-header-phone'),'phone');check(document.querySelector('.brand img').naturalWidth>0,'logo image');check(document.querySelector('.pg-brand-name strong').textContent.includes('پروان گشت کاسپین'),'brand text');check(getComputedStyle(document.querySelector('.pg-brand-name strong')).color==='rgb(17, 42, 62)','dark readable brand');if(innerWidth<701){document.getElementById('menuToggle').click();check(document.getElementById('mainNav').classList.contains('open'),'mobile menu');}const d=document.getElementById('travelDate');d.value='14051002';d.dispatchEvent(new Event('input',{bubbles:true}));check(d.value==='۱۴۰۵/۱۰/۰۲','public date');check(document.documentElement.scrollWidth<=innerWidth+3,'horizontal overflow');document.body.dataset.smoke='passed'}catch(e){document.body.dataset.smoke='failed';document.body.dataset.reason=String(e.message).slice(0,200)}});}
const wrap=f=>'<script>('+f.toString()+')()</script>';
const server=http.createServer((req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),rel=u.pathname==='/'?'index.html':u.pathname.slice(1);
 if(u.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'});return res.end('{}');}
 let f=path.join(process.cwd(),rel);if(rel.startsWith('fonts/'))f=path.join(process.cwd(),'node_modules','@fontsource-variable','vazirmatn','files',path.basename(rel).replace('.woff2','-wght-normal.woff2'));
 if(!f.startsWith(process.cwd()+path.sep)||!type[path.extname(f)]||!fs.existsSync(f)){res.writeHead(404);return res.end();}
 let bytes=fs.readFileSync(f);if(rel==='staff.html'){const role=u.searchParams.get('role')||'owner';bytes=Buffer.from(bytes.toString().replace('<head>','<head>'+injected(role)).replace('</body>',wrap(browserDriver)+'</body>'));}else if(rel==='index.html'){bytes=Buffer.from(bytes.toString().replace('</body>',wrap(publicDriver)+'</body>'));}
 res.writeHead(200,{'Content-Type':type[path.extname(f)]});res.end(bytes);
 }catch{res.writeHead(500);res.end();}});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{for(const [url,size] of [['/','1280,900'],['/','390,844'],...roles.map(r=>['/staff.html?role='+r,r==='owner'?'1280,900':'390,844'])]){
 const {stdout}=await exec(browser,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--disable-extensions','--window-size='+size,'--virtual-time-budget=7000','--dump-dom',base+url],{timeout:35000,maxBuffer:5000000});
 const body=stdout.match(/<body[^>]*>/)?.[0]||'';assert.match(body,/data-smoke="passed"/,url+' '+size+' '+body);console.log('Browser smoke:',url,size,body.match(/data-modules="(\d+)"/)?.[1]||'home');
 }}finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
