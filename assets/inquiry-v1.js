(function(root){
'use strict';
const digits=s=>String(s??'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).trim();
function date(value){const s=digits(value);if(!s)return '';const m=s.match(/^(1[34]\d{2})[/-](\d{1,2})[/-](\d{1,2})$/);if(!m)return null;const y=Number(m[1]),mo=Number(m[2]),day=Number(m[3]);if(mo<1||mo>12||day<1||day>(mo<=6?31:30))return null;return y+'/'+String(mo).padStart(2,'0')+'/'+String(day).padStart(2,'0');}
function count(value,min=0,max=27){const s=digits(value);if(!/^\d{1,2}$/.test(s))return null;const n=Number(s);return n>=min&&n<=max?n:null;}
function party(value){const total=count(value.total,1),young=count(value.young),child=count(value.child),infant=count(value.infant);if([total,young,child,infant].includes(null)||young+child+infant>total)return null;return {total,young,child,infant,adult:total-young-child-infant,manual:total>=12};}
function ages(value){const s=digits(value);if(!s)return '';if(s.length>55||!/^[\d\s،,وماهسال]+$/.test(s))return null;const numbers=s.match(/\d+/g)||[];return numbers.length&&numbers.every(x=>Number(x)<=11&&x.length<=2)?s:null;}
const api={date,count,party,ages};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanInquiry=api;
})(typeof globalThis!=='undefined'?globalThis:this);