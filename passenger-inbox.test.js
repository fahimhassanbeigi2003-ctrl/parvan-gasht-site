'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto'),{Readable}=require('node:stream');
const {PGlite}=require('@electric-sql/pglite'),live=require('./live-inquiry-route'),staff=require('./staff-route'),accounts=require('./staff-accounts'),cal=require('./passenger-rules');
async function run(){
 const db=new PGlite(),client={query:async(sql,args)=>{const r=await db.query(sql,args);return {...r,rowCount:r.rows.length||r.affectedRows};},release(){}};
 const pool={...client,connect:async()=>client};
 Object.assign(process.env,{CRM_MODE:'live',STAFF_MODE:'enabled',PASSENGER_REGISTRATION:'enabled',INQUIRY_MODE:'pilot',CRM_DATA_KEY:crypto.randomBytes(32).toString('hex')});
 const origin='https://parvangashtcaspian.ir';
 let session='';
 async function call(path,b,expected=200){
  const req=Readable.from(b?[Buffer.from(JSON.stringify(b))]:[]);
  req.headers={origin,'content-type':'application/json',cookie:'__Host-pgstaff='+session};
  req.method=b?'POST':'GET';let out;
  await (path.startsWith('staff/')?staff:live).handle(req,{setHeader(){}},new URL('/api/'+path,origin),pool,(_,status,data)=>{out={status,data};});
  a.equal(out.status,expected,path+' '+JSON.stringify(out.data?.error));return out.data;
 }
 try{
 const password=crypto.randomBytes(18).toString('hex'),owner=await accounts.bootstrap(pool,'sampleowner',password);
 const account={username:'testclient',password,register:true};
 const body={account,token:crypto.randomBytes(32).toString('hex'),hotel:'مرتضوی',train:'raja',nights:2,date:cal.str(cal.jalali(new Date(Date.now()+864000000))),adult:1,young:0,child:0,infant:0,consent:true,identity:{phone:'09121234567',city:'قزوین',station:'قزوین',consent:true,people:[{first:'نام نمونه',last:'خانوادگی نمونه',birth:'1370/01/01',nationalId:'1234567891'}]}};
 const {reference:id}=await call('inquiries/create',body,201);
 const login={username:account.username,password};
 await call('inquiries/account',{...login,password:password+'x'},401);
 const trips=async()=> (await call('inquiries/account',login)).items;
 a.equal((await trips())[0].token,body.token);
 await call('staff/publish-trip',{id},401);
 session=(await accounts.login(pool,owner.username,password)).token;
 const change=(from,to,revision)=>call('staff/review',{id,from,to,revision});
 const price={id,amount:36000000,revision:3};
 await call('staff/publish-trip',price,409);
 await change('new','reviewing',1);await change('reviewing','reviewed',2);
 await call('staff/publish-trip',price);
 a.equal((await trips())[0].amount,price.amount);
 const dashboard=await call('staff/dashboard');
 a.equal(Number(dashboard.inquiries.find(x=>x.id===id).inbox.amount),price.amount);
 await call('staff/publish-trip',price,409);
 const pdf=Buffer.from('%PDF-1.4\n%%EOF').toString('base64');
 await call('staff/publish-trip',{...price,revision:4,pdf:'invalid'},409);
 await call('staff/publish-trip',{...price,revision:4,pdf});
 a.equal((await trips())[0].issued,true);
 const grant=(await trips())[0].grant;
 a.equal((await call('inquiries/account',{grant,ticket:id})).pdf,pdf);
 await call('inquiries/account',{grant,ticket:crypto.randomUUID()},401);
 const other={...account,username:'otherclient'};
 await call('inquiries/create',{...body,account:other,token:'b'.repeat(64)},201);
 await call('inquiries/account',{...other,ticket:id},401);
 await change('reviewed','closed',5);
 await call('inquiries/account',{grant,ticket:id},404);
 console.log('Registration, counter review, quote, PDF delivery, isolation and closure passed');
 }finally{await db.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
