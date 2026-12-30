const Excel=require('exceljs'),policy=require('./access-policy'),history=require('./operational-history'),assert=require('node:assert/strict');
const server=require('child_process').spawn(process.execPath,['server.js'],{env:{PATH:process.env.PATH,PORT:'3189'}});
(async()=>{
 const browser=await require('playwright-core').chromium.launch({executablePath:'/usr/bin/chromium'});
 try{
 const page=await browser.newPage({viewport:{width:360,height:800}});
 page.setDefaultTimeout(5000);
 page.on('pageerror',e=>console.log(e.message));
 page.on('dialog',d=>d.accept());
 let data={active:false},saved;
 const account={role:'owner',username:'sample',id:'11111111-1111-4111-8111-111111111111'},base={account,grants:policy.grants.owner,inquiries:[],acquisition:[],demoFinance:{items:[],payments:[]}};
 await page.route('**/api/staff/**',async r=>{
 const k=new URL(r.request().url()).pathname.split('/').pop(),b=r.request().postDataJSON();
 let json={items:[],summary:{},mode:'test'};
 if(['me','dashboard'].includes(k))json=base;
 if(k==='accounting-archive'&&b){saved=b;json={item:{id:'a'.repeat(64)}};}
 if(k==='archive-review')json={revision:0,payload:null};
 if(k==='operational-history'){
 if(b)data={active:true,...history.projection(history.normalize(b),'owner')};
 json=data;
 }
 await r.fulfill({json});
 });
 await page.goto('http://127.0.0.1:3189/staff.html');
 await page.click('[data-module="historical"]');
 for(const id of ['customerBook','officeBook']){
 const book=new Excel.Workbook(),s=book.addWorksheet('آذر ۱۴۰۳');
 if(id==='customerBook')s.getRow(3).values=[1,'مسافر نمونه',2,null,null,null,100,200,'هتل نمونه',200,1000,600,400,500];
 else s.addRow(['اجاره',10000000,'5']);
 await page.setInputFiles('#'+id,{name:id+'.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await book.xlsx.writeBuffer()});
 }
 await page.fill('#archiveKey','ab'.repeat(32));await page.click('#archiveUpload');
 await page.waitForFunction(()=>!document.querySelector('#archiveUpload').disabled);
 console.log(await page.innerText('#archiveStatus'));
 assert.ok(saved.ciphertext);
 await page.getByText('انتقال و همگام‌سازی سوابق واقعی با سامانه عملیاتی',{exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#archiveStatus').textContent.includes('همگام شد'));
 await page.reload();await page.click('[data-module="customers"]');
 const host=page.locator('#customersPanel [data-operational-panel]');
 await host.locator('input').fill('نمونه');
 await host.locator('select').selectOption({label:'پرداخت بخشی'});
 await host.locator('summary').click();
 assert.match(await host.innerText(),/۶۰۰/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);console.log('Mobile XLSX import, mock persistence, reload and partial payment filter passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.kill());
