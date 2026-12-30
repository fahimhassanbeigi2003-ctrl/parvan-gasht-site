'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright-core');
const pricing=require('./pricing');
const {execFileSync}=require('node:child_process');
async function run(){
 const executablePath=['chromium','google-chrome','chromium-browser','google-chrome-stable'].map(name=>{try{return execFileSync('which',[name],{encoding:'utf8'}).trim()}catch{return null}}).find(Boolean);
 if(!executablePath){if(process.env.CI)throw Error('Chromium is required in CI');console.log('Lab browser skipped: no Chrome');return;}
 const browser=await chromium.launch({executablePath});
 try{
 for(const width of [360,1280]){
  const page=await browser.newPage({viewport:{width,height:820}});
  const errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())});
  page.setDefaultTimeout(4000);
  await page.setContent(require('./booking-lab')());
  await page.evaluate(()=>document.fonts.ready);
  const click=name=>page.getByRole('button',{name}).click();
  const contains=async text=>assert.ok((await page.innerText('body')).includes(text),text);
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const pdf=async name=>{
   const bytes=await page.pdf({format:'A4',printBackground:true});
   assert.equal((bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1);
   if(width===1280&&process.env.LAB_OUTPUT)fs.writeFileSync(process.env.LAB_OUTPUT+'/'+name+'.pdf',bytes);
  };
  await fits();
  await click('بررسی مشخصات');
  await contains('رضایت‌نامه نمونه');
  await pdf('consent-sample');
  await click('اصلاح سفر');
  await page.selectOption('#nights','4');
  await click('بررسی مشخصات');
  await contains(pricing.quote(pricing.catalog.hotels[0],2,4,2).total.toLocaleString('fa-IR'));
  await click('ثبت آزمایشی');
  await click('لغو آزمایشی');
  await contains('درخواست لغو شد');
  await click('شروع دوباره');
  await click('بررسی مشخصات');
  await click('ثبت آزمایشی');
  const code=await page.innerText('#view bdi');
  await page.click('#track summary');
  await page.fill('#key','wrong');
  await click('پیگیری');
  await contains('پیدا نشد');
  await page.fill('#key',code);
  await click('پیگیری');
  await contains('ثبت استعلام');
  await click('تأیید نمونه توسط کارشناس');
  await click('ادامه به پرداخت');
  await contains('ابتدا مطالعه');
  await page.check('#agree');
  await pdf('contract-sample');
  await click('ادامه به پرداخت');
  await click('آزمون پرداخت ناموفق');
  await contains('مانده تغییر نکرد');
  await click('بیعانه');
  await contains('۹٬۳۸۰٬۰۰۰');
  await click('تسویه');
  await contains('واچر هتل');
  await fits();
  await pdf('voucher-sample');
  await page.click('#sample');
  for(const tab of await page.locator('[data-sheet]').all()){
   await tab.click();
   await fits();
   assert.ok(await page.isVisible('#screen h2'));
  }
  assert.equal(await page.locator('[data-sheet]').count(),5);
  await page.click('#remove');
  assert.equal(await page.innerText('#screen'),'');
  assert.equal(await page.isVisible('#trip'),true);
  assert.equal(await page.locator('[data-sheet]').count(),0);
  assert.deepEqual(errors,[]);
  assert.deepEqual(network,[]);
  console.log('Offline booking lifecycle passed',width,code);
  await page.close();
 }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
