'use strict';
const http = require('node:http');
const { createReadStream } = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { Pool } = require('pg');
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, max: 4, connectionTimeoutMillis: 3000, query_timeout: 3000, idleTimeoutMillis: 10000 }) : null;
if (pool) pool.on('error', () => console.error('Database pool error'));
const root = __dirname;
const fontFiles = Object.freeze({
  '/fonts/vazirmatn-arabic.woff2':'vazirmatn-arabic-wght-normal.woff2',
  '/fonts/vazirmatn-latin.woff2':'vazirmatn-latin-wght-normal.woff2',
  '/fonts/vazirmatn-latin-ext.woff2':'vazirmatn-latin-ext-wght-normal.woff2'
});
const admin = require('./admin');
const publicRates = require('./public-rates');
const banners = require('./site-banners');
const settings = require('./site-settings');
const settingsRules = require('./site-settings-rules');
const catalogContent = require('./catalog-content');
const catalogRules = require('./catalog-content-rules');
const hotelFallback = require('./hotel-display');
const gallery = require('./site-gallery');
const galleryRules = require('./gallery-rules');
const liveInquiry = require('./live-inquiry-route');
const staff = require('./staff-route');
const paymentPilot=require('./nextpay-pilot');
const mime = { '.css':'text/css; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.xml':'application/xml; charset=utf-8', '.html':'text/html; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.svg':'image/svg+xml', '.gif':'image/gif', '.avif':'image/avif', '.ico':'image/x-icon' };
const send = (res, status, body) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(body)); };
const server = http.createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Strict-Transport-Security','max-age=31536000');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Content-Security-Policy',"object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
  try {
    const url = new URL(req.url,'http://localhost');
    if (await paymentPilot.handle(req,res,url,pool,send)) return;
    if (await staff.handle(req,res,url,pool,send)) return;
    if (await admin(req,res,url,pool,send)) return;
    if (await liveInquiry.handle(req,res,url,pool,send)) return;
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res,405,{error:'method_not_allowed'});
    if(url.pathname==='/booking-lab.html'){
      const html=require('./booking-lab')();
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
      return res.end(req.method==='HEAD'?undefined:html);
    }
    if (Object.hasOwn(fontFiles,url.pathname)) {
      const file = path.join(root,'node_modules','@fontsource-variable','vazirmatn','files',fontFiles[url.pathname]);
      try {
        const stat=await fs.stat(file);if(!stat.isFile())return send(res,404,{error:'not_found'});
        res.writeHead(200,{'Content-Type':'font/woff2','Content-Length':stat.size,'Cache-Control':'public, max-age=604800'});
        if(req.method==='HEAD')return res.end();
        const stream=createReadStream(file);stream.on('error',()=>res.destroy());return stream.pipe(res);
      } catch { return send(res,503,{error:'font_not_ready'}); }
    }
    if (url.pathname === '/api/gallery') {
      if (!pool) return send(res,503,{items:[]});
      try { return send(res,200,{items:(await gallery.list(pool,true)).filter(x=>x.slot<=6)}); }
      catch { return send(res,503,{items:[]}); }
    }
    if (url.pathname === '/api/gallery-image') {
      if(req.method!=='GET'||!pool)return send(res,404,{error:'not_found'});
      const slot=Number(url.searchParams.get('slot')),v=url.searchParams.get('v')||'';
      if(!galleryRules.slot(slot)||!/^[a-f0-9-]{36}$/.test(v))return send(res,400,{error:'invalid_input'});
      try{const img=await gallery.image(pool,slot,true,v);if(!img)return send(res,404,{error:'not_found'});return gallery.serve(res,img);}catch{return send(res,503,{error:'not_ready'});}
    }
    if (url.pathname === '/api/banners') {
      if (!pool) return send(res,503,{published:false,slides:[]});
      try { return send(res,200,await banners.publicRead(pool)); }
      catch { return send(res,503,{published:false,slides:[]}); }
    }
    if (url.pathname === '/api/rates') {
      if (!pool) return send(res,503,{published:false});
      try { return send(res,200,await publicRates.get(pool)); }
      catch { return send(res,503,{published:false}); }
    }
    if (url.pathname === '/api/health') {
      if (!pool) return send(res,503,{status:'not_ready'});
      try { await pool.query('SELECT 1'); return send(res,200,{status:'ok',database:'connected'}); }
      catch { return send(res,503,{status:'not_ready'}); }
    }
    const pathname = decodeURIComponent(url.pathname);
    const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
    const isPage = ['services.html','index.html','booking.html','portal.html','passenger.html','staff.html','admin.html','demo-booking.html','passenger-preview.html','voucher.html','contract-preview.html','customer-preview.html','itinerary.html','tour-mashhad.html','tour-kish.html','tour-van.html','tour-istanbul.html','tour-armenia.html','tour-kusadasi.html','about.html','travel-guide.html','blog.html','blog-mashhad-planning.html','blog-hotel-meals.html','blog-train-family.html','blog-foreign-trip.html','blog-budget.html','blog-safe-payment.html','blog-qazvin-trains.html','blog-organizational-travel.html','offers.html'].includes(rel);
    const isSeo = ['robots.txt','sitemap.xml'].includes(rel);
    const isAsset = ['assets/history-import-v1.js','assets/exceljs.min.js','assets/brand-v2.css','assets/brand-v3.css','assets/brand-v4.css','assets/navigation-v1.css','assets/admin-unified-v1.css','assets/admin-shell-v2.css','assets/travel-documents-v1.css','assets/cinematic-v1.css','assets/cinematic-v2.css','assets/sales-support-v1.css','assets/booking-flow.js','assets/inquiry-v1.js','assets/public-rates-v1.js','assets/inquiry-v2.js','assets/booking-flow-v2.js','assets/public-rates-v2.js','assets/hotel-display-v2.css','assets/party-quote-v1.js','assets/party-quote-v1.css','assets/rail-schedule-v1.js','assets/stay-plan-v1.js','assets/profit-v1.js','assets/staff-navigation-v1.js','assets/parvan-experience-v1.css','assets/historical-analytics-v1.js','assets/archive-review-v1.js','assets/operations-documents-v1.js','assets/operations-documents-ui-v1.js','assets/public-experience-v1.css','assets/travel-journal-v1.css','assets/mother-system-v1.js','assets/mother-workspace-v1.js','assets/operational-history-ui-v1.js','assets/passenger-registration-v1.js','assets/campaign-v1.css'].includes(rel);
    const isImage = /^images\/[a-zA-Z0-9_./-]+$/.test(rel) && !rel.split('/').some(s=>s==='..'||s==='.') && mime[path.extname(rel).toLowerCase()] && ['.png','.jpg','.jpeg','.webp','.svg','.gif','.avif','.ico'].includes(path.extname(rel).toLowerCase());
    if (!isPage && !isImage && !isSeo && !isAsset) return send(res,404,{error:'not_found'});
    const file = await fs.realpath(path.join(root,rel==='assets/exceljs.min.js'?'node_modules/exceljs/dist/exceljs.min.js':rel));
    const permitted = (isPage || isSeo || isAsset) ? root : path.join(root,'images');
    if (!file.startsWith(permitted+path.sep)) return send(res,404,{error:'not_found'});
    const stat = await fs.stat(file);
    if (!stat.isFile()) return send(res,404,{error:'not_found'});
    if (['portal.html','passenger.html','staff.html','admin.html','demo-booking.html','passenger-preview.html','voucher.html','contract-preview.html','customer-preview.html','itinerary.html'].includes(rel)) {
      res.setHeader('Cache-Control','no-store');
      res.setHeader('X-Robots-Tag','noindex, nofollow');
    } else if (isImage || isAsset) {
      res.setHeader('Cache-Control',rel.startsWith('images/brand/')?'public, max-age=604800':'public, max-age=3600');
    } else res.setHeader('Cache-Control','no-cache');
    if (['demo-booking.html','passenger-preview.html','voucher.html','contract-preview.html','customer-preview.html','itinerary.html'].includes(rel)) {
      res.setHeader('X-Frame-Options','SAMEORIGIN');
      res.setHeader('Content-Security-Policy',"object-src 'none'; base-uri 'self'; frame-ancestors 'self'");
    }
    if(isPage && !['portal.html','passenger.html','staff.html','admin.html','demo-booking.html','passenger-preview.html','voucher.html','contract-preview.html','customer-preview.html','itinerary.html'].includes(rel)){
      let value=null;
      if(pool){try{value=await settings.publicRead(pool);}catch(e){if(e.code!=='42P01')console.error('Site settings unavailable');}}
      let overrides={};
      if(pool&&(rel==='index.html'||rel==='booking.html'||rel.startsWith('tour-'))){try{overrides=await catalogContent.publicRead(pool);}catch(e){if(e.code!=='42P01')console.error('Catalog content unavailable');}}
      if(value||Object.keys(overrides).length||rel==='index.html'||rel==='booking.html'){
        let images=[];
        if(pool&&(rel==='index.html'||rel==='booking.html'||Object.values(overrides).some(x=>/^[1-6]$/.test(x.imageSlot)))){try{images=await gallery.list(pool,true);}catch{}}
        const heroImage=images.find(x=>String(x.slot)===value?.heroImageSlot)||null;
        let html=await fs.readFile(file,'utf8');
        if(value)html=settingsRules.render(html,rel,value,heroImage);
        if(Object.keys(overrides).length||rel==='index.html'||rel==='booking.html')html=catalogRules.render(html,rel,overrides,images);
        if(rel==='index.html'||rel==='booking.html')html=hotelFallback.render(html,rel);
        const bytes=Buffer.from(html);
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':bytes.length,'Cache-Control':'no-store'});
        return res.end(req.method==='HEAD'?undefined:bytes);
      }
    }
    res.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()],'Content-Length':stat.size});
    if (req.method==='HEAD') return res.end();
    const stream=createReadStream(file); stream.on('error',()=>res.destroy()); stream.pipe(res);
  } catch { if (!res.headersSent) send(res,404,{error:'not_found'}); else res.destroy(); }
});
server.headersTimeout=15000;
server.requestTimeout=90000;
server.keepAliveTimeout=5000;
server.listen(Number(process.env.PORT || 3000),'0.0.0.0');
require('./birthday-club').start(pool);
process.on('SIGTERM',()=>{ server.close(async()=>{if(pool) await pool.end(); process.exit(0);}); });
