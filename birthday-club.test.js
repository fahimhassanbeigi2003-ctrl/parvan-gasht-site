'use strict';
const a=require('node:assert/strict'),club=require('./birthday-club'),crm=require('./crm-counter'),cal=require('./passenger-rules');
const env={CRM_MODE:'live',CRM_DATA_KEY:'ab'.repeat(32),BIRTHDAY_CLUB:'enabled'},cfg=club.config(env);a.ok(cfg);a.equal(club.config({...env,BIRTHDAY_CLUB:'off'}),null);a.equal(club.smsConfig({}),null);
const id=s=>{const r=[...s].reduce((x,c,i)=>x+Number(c)*(10-i),0)%11;return s+String(r<2?r:11-r);};
const now=new Date('2026-12-14T08:00:00Z'),today=cal.jalali(now),birth='1370/'+String(today.m).padStart(2,'0')+'/'+String(today.d).padStart(2,'0');
const identity={phone:'09120000000',consent:true,birthdayOptIn:true,people:[{first:'نام نمونه',last:'خانوادگی نمونه',nationalId:id('123456789'),birth}]};
const m=club.candidate(cfg,identity);a.ok(m);a.equal(m.data.phone,identity.phone);a.ok(!JSON.stringify(m).includes(identity.people[0].nationalId));a.equal(club.candidate(cfg,{...identity,birthdayOptIn:false}),null);a.equal(club.due(m.data,today),true);a.equal(club.due({month:1,day:1},today),false);
const gift=club.coupon(now,'PG-ABCDEF123456');a.equal(gift.amount,184000);a.equal(new Date(gift.expiresAt)-now,30*86400000);a.equal(gift.year,today.y);a.ok(club.message(gift).includes(gift.code));a.ok(club.message(gift).includes('۱۸۴٬۰۰۰'));
let issued=false,records=0;async function query(sql,args=[]){if(sql.startsWith('CREATE')||['BEGIN','COMMIT','ROLLBACK'].includes(sql)||sql.includes('pg_advisory'))return {rows:[]};if(sql.startsWith('SELECT m.phone_key'))return {rows:issued?[]:[{phone_key:m.phoneKey,payload:crm.seal(cfg,m.data)}]};if(sql.startsWith('INSERT INTO club_birthday_gifts')){issued=true;records++;a.equal(args[2],today.y);a.ok(!args[4].includes('۱۸۴'));return {rowCount:1};}throw Error(sql);}
const pool={query,connect:async()=>({query,release(){}})};
(async()=>{a.equal(await club.issue(pool,cfg,now),1);a.equal(await club.issue(pool,cfg,now),0);a.equal(records,1);a.equal(await club.issue(pool,cfg,new Date('2026-12-14T00:00:00Z')),0);
const transport=async(url,o)=>{a.ok(url.startsWith('https://api.kavenegar.com/v1/'));a.equal(o.method,'POST');a.equal(o.body.get('receptor'),identity.phone);a.ok(o.body.get('message').includes(gift.code));return {ok:true,json:async()=>({return:{status:200},entries:[{messageid:12345}]})};};
a.equal(await club.sendSms({apiKey:'synthetic',sender:'100000'},identity.phone,gift,transport),'12345');
const bad=async()=>({ok:true,json:async()=>({return:{status:200},entries:[]})});
await a.rejects(()=>club.sendSms({apiKey:'synthetic',sender:'100000'},identity.phone,gift,bad));
console.log('Birthday club: consent, private member data, Tehran birthday, 30-day credit, one annual issue and mocked SMS acceptance passed');})().catch(e=>{console.error(e);process.exitCode=1;});
