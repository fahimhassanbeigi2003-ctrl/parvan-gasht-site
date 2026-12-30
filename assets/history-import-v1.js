(function(root){
'use strict';
function number(value){
 if(typeof value!=='string')return value;
 const s=value.trim().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)%16));
 if(!/^-?(?:\d+|\d{1,3}(?:[,٬]\d{3})+)$/.test(s))return value;
 const n=Number(s.replace(/[,٬]/g,''));
 return Number.isSafeInteger(n)?n:value;
}
async function parse(files,Excel,h){
 const records=[],ignored=[],included=[];
 for(const [kind,file] of Object.entries(files)){
  if(!file||file.size>8000000)throw Error('هر دو فایل xlsx را انتخاب کنید. حداکثر حجم هر فایل ۸ مگابایت است.');
  const book=new Excel.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  book.eachSheet(ws=>{
   if(ws.state==='hidden'||ws.state==='veryHidden'||!h.period(ws.name)){ignored.push(ws.name);return;}
   included.push(ws.name);
   ws.eachRow((row,index)=>{
    const cells={};
    const columns=kind==='customers'?'BCDEFGHIJKLMN':'ABC';
    for(const col of columns){
     const cell=row.getCell(col);
     if(cell.isMerged&&cell.master!==cell)continue;
     let value=cell.value;
     if(value==null)continue;
     if(value.formula||value.sharedFormula)value=value.result??null;
     if(value instanceof Date)value=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'UTC',year:'numeric',month:'2-digit',day:'2-digit'}).format(value).replace(/(\d+)\/(\d+)\/(\d+).*/,'$3/$1/$2');
     if(value?.richText)value=value.richText.map(t=>t.text).join('');
     if(value?.text)value=value.text;
     if(typeof value==='object')value=null;
     if((kind==='customers'?'CGHJKLMN':'B').includes(col))value=number(value);
     cells[col]={value};
    }
    if(Object.keys(cells).length)records.push({kind,sheet:ws.name,row:index,cells,candidate:true});
    if(records.length>10000)throw Error('تعداد ردیف‌ها بیشتر از ظرفیت ۱۰ هزار ردیف است.');
   });
  });
 }
 const report=h.analyze(records);
 if(!report.profiles.length||!report.officeSheets.some(x=>x.rows))throw Error('ردیف مسافر یا هزینه پیدا نشد. نام ماه، ترتیب فایل‌ها و ستون‌ها را بررسی کنید.');
 return {records,report,ignored,included};
}
if(typeof module!=='undefined'&&module.exports)module.exports=parse;
else root.parseHistory=parse;
})(globalThis);
