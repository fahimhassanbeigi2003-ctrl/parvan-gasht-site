'use strict';
const assert=require('node:assert/strict'),Excel=require('exceljs'),parse=require('./assets/history-import-v1');
const h=require('./assets/historical-analytics-v1'),history=require('./operational-history'),review=require('./assets/archive-review-v1');
async function file(customers){
 const b=new Excel.Workbook(),s=b.addWorksheet('آذر ماه ۱۴۰۳');
 b.addWorksheet('خلاصه');
 if(customers){
  s.getRow(3).values=[1,'مسافر نمونه','۲','1403/09/02','1403/09/05','1403/09/08',100,200,'هتل نمونه',200,'۱٬۰۰۰','٦٠٠',{formula:'K3-L3',result:400},500];
  s.getRow(4).values=[2,'ناقص',1,null,null,null,0,0,null,0,100,null,100,100];
  s.getRow(6).values=[4,'تسویه نمونه',1,null,null,null,0,{formula:'1-1',result:0},null,0,500,500,{formula:'K6-L6',result:0},500];
  s.getRow(5).values=[3,'جمع',3];
 }else s.addRow(['اجاره آزمایشی','۱۰٬۰۰۰٬۰۰۰','5']);
 const buffer=await b.xlsx.writeBuffer();
 return {size:buffer.length,arrayBuffer:()=>buffer};
}
(async()=>{
 const files={customers:await file(true),office:await file(false)};
 const {records,report,ignored}=await parse(files,Excel,h);
 assert.equal(ignored.length,2);
 assert.equal(report.profiles.length,3);
 assert.equal(report.profiles[2].balance,0);
 assert.equal(report.exclusions.financialIncomplete,1);
 assert.equal(report.periods[0].office,10000000);
 assert.equal(report.periods[0].balance,400);
 assert.equal(report.periods[0].received,1100);
 const payload=history.normalize({archiveId:'a'.repeat(64),confirmed:true,revision:0,review:review.empty(),records});
 assert.equal(history.projection(payload,'owner').customers[0].gross,500);
 assert.equal(history.projection(payload,'sales').customers[0].gross,undefined);
 await assert.rejects(parse({customers:files.customers},Excel,h));
 console.log('Two XLSX workbooks, totals, incomplete rows and permissions passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
