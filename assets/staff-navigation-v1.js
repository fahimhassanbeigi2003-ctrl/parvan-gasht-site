(function(root){
'use strict';
const modules=[
 {id:'counter',title:'کانتر حضوری',desc:'ثبت پیش‌نویس خدمات و مشتری',icon:'desk',group:'operations',grants:['crm.write'],target:'counterPanel'},
 {id:'online',title:'درخواست‌های اینترنتی',desc:'پیگیری و بررسی درخواست‌ها',icon:'globe',group:'operations',grants:['bookings.read'],target:'onlinePanel'},
 {id:'customers',title:'مشتریان و پرونده‌ها',desc:'سوابق، تماس و خدمات مشتری',icon:'users',group:'operations',grants:['crm.read'],target:'customersPanel'},
 {id:'contracts',title:'قراردادها و اسناد',desc:'قرارداد و مدارک سفر',icon:'file',group:'operations',grants:['contracts.manage','contracts.draft'],planned:true,detail:'قرارداد متصل به پرونده واقعی، نسخه‌بندی و چاپ؛ در مرحله توسعه.'},
 {id:'voucher',title:'واچر و کانفرم هتل',desc:'آماده‌سازی پیش‌نویس قابل چاپ',icon:'hotel',group:'operations',grants:['contracts.manage','contracts.draft'],target:'voucherDraftPanel'},
 {id:'finance',title:'حسابداری سفر',desc:'دریافتی، مانده، هزینه و سود',icon:'wallet',group:'finance',grants:['finance.read'],target:'costsPanel'},
 {id:'office',title:'صندوق و هزینه‌های دفتر',desc:'ورودی، خروجی و اسناد مالی',icon:'cash',group:'finance',grants:['finance.read'],target:'officePanel',detail:'دفتر آزمایشی مستقل از حسابداری واقعی.'},
 {id:'payment',title:'آزمون واقعی درگاه',desc:'پرداخت محدود مالک و تأیید بانکی',icon:'wallet',group:'management',roles:['owner'],target:'paymentPilotPanel'},
 {id:'readiness',title:'امنیت و آمادگی بهره‌برداری',desc:'وضعیت اتصال، کلیدها و موانع انتشار',icon:'shield',group:'management',roles:['owner'],target:'readinessPanel'},
 {id:'historical',title:'تحلیل عملکرد دفتر',desc:'سود و فروش هفتگی، ماهانه و سالانه از بایگانی واقعی',icon:'chart',group:'management',roles:['owner'],target:'archivePanel'},
 {id:'documents',title:'مرکز اسناد خصوصی',desc:'قرارداد، واچر، رسید دستی و چاپ PDF',icon:'file',group:'operations',roles:['owner'],target:'archivePanel'},
 {id:'instruments',title:'چک و اقساط',desc:'سررسید، وصول و پرداخت تأییدشده',icon:'wallet',group:'finance',roles:['owner'],target:'archivePanel'},
 {id:'reconcile',title:'تطبیق مطالبات و هزینه‌ها',desc:'مانده‌های تأییدشده و دسته‌بندی گردش واقعی دفتر',icon:'wallet',group:'finance',roles:['owner'],target:'archivePanel'},
 {id:'archive',title:'بایگانی اکسل',desc:'سوابق رمزگذاری‌شده مالک',icon:'archive',group:'finance',roles:['owner'],target:'archivePanel'},
 {id:'reports',title:'گزارش مدیریتی',desc:'تقاضا، هتل و جذب مشتری',icon:'chart',group:'management',grants:['reports.acquisition'],target:'acquisitionPanel'},
 {id:'demo',title:'آزمایش رزرو و پرداخت',desc:'گزارش شبیه‌سازی، نه فروش واقعی',icon:'flask',group:'management',grants:['finance.read','reports.sales'],target:'demoFinancePanel'},
 {id:'team',title:'کارکنان و دسترسی‌ها',desc:'مدیریت حساب و نقش همکاران',icon:'users',group:'management',grants:['accounts.manage'],target:'accountPanel'},
 {id:'site',title:'مدیریت سایت',desc:'ویرایش و انتشار محتوا',icon:'settings',group:'management',grants:['content.manage'],target:'contentPanel'},
 {id:'tickets',title:'سامانه فروش بلیت',desc:'ورود به سایت مستقل فروش بلیت',icon:'ticket',group:'operations',grants:['bookings.read'],url:'https://parvangasht.ir',detail:'پیوند به سامانه مستقل؛ همگام‌سازی فروش هنوز برقرار نشده است.'}
];
const groups={operations:'عملیات و فروش',finance:'مالی و حسابداری',management:'مدیریت و گزارش‌ها'};
function visible(account,grants){if(!account||!Array.isArray(grants))return [];return modules.filter(x=>x.roles?x.roles.includes(account.role):x.grants.some(g=>grants.includes(g)));}
function choose(id,items){return items.find(x=>x.id===id)||null;}
const api={modules,groups,visible,choose};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ParvanWorkspace=api;
})(typeof globalThis!=='undefined'?globalThis:this);
