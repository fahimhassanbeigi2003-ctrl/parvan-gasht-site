(function(root){
'use strict';
const keys=['raja','ghadir','six','fadaak'];
function rows(data,names){if(!data||data.published!==true||!Array.isArray(data.hotels)||data.hotels.length!==names.length)return null;const out={};for(const name of names){const h=data.hotels.find(x=>x.name===name);if(!h||!Number.isSafeInteger(h.extra)||h.extra<=0||h.extra>1000000000||!Array.isArray(h.rates)||h.rates.length!==4||!h.rates.every(x=>Number.isSafeInteger(x)&&x>0&&x<=1000000000))return null;out[name]={extra:h.extra,rates:h.rates.slice()};}return out;}
function amount(h,train,nights){const i=keys.indexOf(train);return h&&i>=0&&Number.isInteger(nights)&&nights>=2&&nights<=8?h.rates[i]+(nights-2)*h.extra:null;}
const api={rows,amount};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanRates=api;
})(typeof globalThis!=='undefined'?globalThis:this);