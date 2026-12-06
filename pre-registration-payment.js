'use strict';
function validCard(s){if(typeof s!=='string'||!/^\d{16}$/.test(s)||/^([0-9])\1{15}$/.test(s))return false;return [...s].reduce((sum,c,i)=>{const n=Number(c)*(i%2===0?2:1);return sum+(n>9?n-9:n)},0)%10===0;}
function details(status,env=process.env){if(status!=='reviewed'||env.PRE_REG_CARD_DISPLAY!=='verified')return null;const card=env.PRE_REG_CARD_NUMBER,holder=env.PRE_REG_CARD_HOLDER;if(!validCard(card)||typeof holder!=='string'||!holder.trim()||holder.length>100||/[<>\u0000-\u001f]/.test(holder))return null;return {card,holder:holder.trim(),notice:'صرفاً اطلاعات مقصد؛ پیش از هر واریز، مبلغ و شرایط را مستقیماً با دفتر تأیید کنید. این سامانه پرداخت یا رزرو قطعی انجام نمی‌دهد.'};}
module.exports={details,validCard};
