'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomBytes}=require('node:crypto');
const {Readable}=require('node:stream');
const {PGlite}=require('@electric-sql/pglite');
const {chromium}=require('playwright-core');
const accounts=require('./staff-accounts'),staff=require('./staff-route');
const office=require('./office-live-ledger'),crm=require('./crm-counter');
async function run(){
 const db=new PGlite();
 Object.assign(process.env,{CRM_MODE:'live',STAFF_MODE:'enabled',OFFICE_LIVE_MODE:'enabled',CRM_DATA_KEY:randomBytes(32).toString('hex'),PASSENGER_REGISTRATION:'enabled'});
 const client={async query(sql,args){
  const r=await db.query(sql,args);
  return {...r,rowCount:r.rows.length||r.affectedRows};
 },release(){}};
 const pool={...client,connect:async()=>client};
 const executablePath=['chromium','google-chrome','chromium-browser','google-chrome-stable'].map(name=>{try{return require('node:child_process').execFileSync('which',[name],{encoding:'utf8'}).trim()}catch{return null}}).find(Boolean);
 if(!executablePath){await db.close();console.log('Walk-in browser skipped: no Chrome');return;}
 const browser=await chromium.launch({executablePath});
 const page=await browser.newPage({serviceWorkers:'block',offline:true,viewport:{width:1280,height:900}});
 page.setDefaultTimeout(5500);
 const writes=[];
 const password=randomBytes(16).toString('hex')+'Za1!';
 try{
 const owner=await accounts.bootstrap(pool,'sampleowner',password);
 assert.ok(owner);
 const {token}=await accounts.login(pool,owner.username,password);
 const origin='https://parvangashtcaspian.ir'; // Playwright intercepts every URL below.
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname;
  if(url.origin!==origin)return route.abort();
  if(path.startsWith('/api/staff/')){
   const req=Readable.from(request.postDataBuffer()?[request.postDataBuffer()]:[]);
   req.method=request.method();
   req.headers={...request.headers(),cookie:'__Host-pgstaff='+token};
   let reply;
   await staff.handle(req,{setHeader(){}},url,pool,(_,status,json)=>{reply={status,json}});
   if(req.method==='POST')writes.push([path,reply.status]);
   if(reply.status>=400)console.log(path,reply.status);return route.fulfill(reply);
  }
  if(path==='/staff.html'||/^\/assets\/[a-z0-9-]+\.(js|css)$/.test(path)||path==='/images/brand/logo-v1.png')return route.fulfill({path:'.'+path});
  return route.abort();
 });
 page.on('dialog',d=>d.accept());
 page.on('pageerror',e=>console.error(e.message));
 const tile=async id=>{if(await page.isVisible('#'+id+'Panel'))return;if(await page.isVisible('#crmBack'))await page.click('#crmBack');await page.click('[data-module="'+id+'"]');};
 const fill=(id,value)=>page.fill('#'+id,value);
 await page.goto(origin+'/staff.html',{waitUntil:'domcontentloaded'});
 await tile('counter');
 await page.selectOption('.crm-kind','rail');
 await fill('crmPhone','09000000012');
 await fill('crmName','مسافر آزمایشی گذری');
 await page.selectOption('#crmChannel','walkin');
 await page.fill('.crm-count','2');
 await page.fill('.crm-amount','13400000');
 await page.check('#crmConsent');
 await page.click('#crmSave');
 await page.waitForFunction(()=>document.querySelector('#crmStatus').textContent.includes('ثبت شد'));
 await tile('customers');
 await page.locator('#crmCases').getByText('مسافر آزمایشی گذری',{exact:true}).waitFor();
 const cases=await crm.list(pool,owner,crm.config());
 assert.equal(cases.length,1);
 assert.equal(cases[0].channel,'walkin');
 assert.equal(cases[0].total,13400000);
 console.log('Customer record and walk-in quote',cases[0].total);
 await tile('office');
 const form=page.locator('#officePanel form').first();
 await form.getByLabel('دسته').selectOption('rent');
 await form.getByLabel('روش').selectOption('bank');
 await form.getByLabel('مبلغ تومان').fill('10000000');
 await form.getByLabel('مرجع رسید').fill('TEST-RENT');
 await form.getByLabel('شرح سند').fill('پرداخت اجاره آزمایشی');
 await form.getByRole('button',{name:'ثبت سند واقعی'}).click();
 await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('سند واقعی ثبت شد'));
 await tile('office');
 await page.locator('#officePanel').getByText(/۱۰٬۰۰۰٬۰۰۰/).first().waitFor();
 const ledger=await office.list(pool,owner,office.config());
 assert.equal(ledger.items[0].payload.category,'rent');
 assert.equal(ledger.summary.expense,10000000);
 assert.equal(ledger.summary.bank,-10000000);
 assert.equal(ledger.summary.income,0);
 console.log('Office ledger',ledger.summary,writes);
 const costs=require('./inquiry-costs');
 const queue=await costs.list(pool);
 assert.equal(queue.length,1);
 assert.equal(queue[0].id,cases[0].id);
 assert.equal(queue[0].quoted,13400000);
 assert.equal((await costs.report(pool)).totals.count,0);
 const tripId=cases[0].id;
 await tile('finance');
 await page.locator('#costsPanel summary').filter({hasText:'پرونده مشتری'}).click();
 const sheet=page.locator('#costsPanel details').filter({hasText:'پرونده مشتری'}).locator('form');
 assert.equal(await sheet.locator('input').first().inputValue(),'۱۳٬۴۰۰٬۰۰۰');
 for(const [index,value] of [13400000,0,2000000,2000000,5500000,500000].entries())
  await sheet.locator('input').nth(index+1).fill(String(value));
 await sheet.getByRole('button',{name:'ثبت برگه مالی'}).click();
 await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('برگه مالی و تاریخچه'));
 await tile('finance');
 await page.locator('#costsPanel').getByText(/۳٬۴۰۰٬۰۰۰/).first().waitFor();
 const {totals}=await costs.report(pool);
 assert.equal(totals.completeProfit,3400000);
 assert.equal(totals.completeCost,10000000);
 assert.equal(totals.outstanding,0);
 assert.equal(totals.completeProfit-ledger.summary.expense,-6600000);
 const caseFinance=require('./case-finance');
 const revisions=await caseFinance.history(pool,tripId);
 assert.equal(revisions.length,1);
 assert.equal(await caseFinance.save(pool,tripId,0,revisions[0].data,owner.id),null);
 await tile('customers');
 await page.locator('#crmCases').getByText(/سود ناخالص ۳٬۴۰۰٬۰۰۰/).waitFor();
 const docs=page.locator('#crmCases .case-documents');
 await docs.locator('summary').click();
 for(const kind of ['consent','contract','voucher','receipt']){
  await docs.locator('select').selectOption(kind);
  const content=await docs.locator('section').innerText();
  assert.ok(content.includes(tripId)&&content.includes('مسافر آزمایشی گذری'));
  if(kind==='receipt')assert.ok(content.includes('۱۳٬۴۰۰٬۰۰۰'));
 }
 await tile('office');
 await page.locator('#officePanel').getByText(/۶٬۶۰۰٬۰۰۰/).waitFor();
 assert.equal((await office.list(pool,owner,office.config())).summary.income,0);
 const changed={...revisions[0].data,received:4000000};
 assert.ok(await caseFinance.save(pool,tripId,1,changed,owner.id));
 const next=await costs.report(pool);
 assert.equal(next.totals.count,1);
 assert.equal(next.totals.outstanding,9400000);
 assert.equal(next.totals.completeProfit,3400000);
 await caseFinance.balances(pool,cases);
 assert.equal(cases[0].account.received,4000000);
 assert.equal(cases[0].account.outstanding,9400000);
 assert.equal((await caseFinance.history(pool,tripId)).length,2);
 console.log('Linked walk-in, customer balance and revision checks passed',totals);
 }catch(e){
 console.error(await page.evaluate(()=>['msg','crmStatus','officePanel'].map(id=>document.getElementById(id)?.innerText.slice(0,800))),writes);
 throw e;
 }finally{await browser.close();await db.close()}
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
