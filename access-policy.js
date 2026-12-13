'use strict';
// This policy is for the new account-based application, not the legacy shared-password demo.
const grants=Object.freeze({
 owner:Object.freeze(['crm.read','crm.write','accounts.manage','reports.sales','reports.acquisition','bookings.read','bookings.review','bookings.confirm','bookings.cancel','contracts.manage','finance.read','finance.record','finance.refund','content.manage','content.publish','rates.manage','audit.read']),
 manager:Object.freeze(['crm.read','crm.write','reports.sales','reports.acquisition','bookings.read','bookings.review','bookings.confirm','bookings.cancel','contracts.manage','finance.read','audit.read']),
 sales:Object.freeze(['crm.read','crm.write','bookings.read','bookings.review','contracts.draft']),
 accountant:Object.freeze(['finance.read','finance.record','finance.refund.request','reports.sales']),
 site_manager:Object.freeze(['content.manage','content.publish','reports.acquisition']),
 passenger:Object.freeze(['own.booking.read','own.contract.accept','own.documents.read','own.payment.read'])
});
function allowed(role,action,context={}){
 if(typeof role!=='string'||!Object.hasOwn(grants,role)||!grants[role].includes(action))return false;
 if(action.startsWith('own.'))return typeof context.accountId==='string'&&context.accountId.length>0&&context.accountId===context.resourceAccountId;
 return true;
}
module.exports={grants,allowed};
