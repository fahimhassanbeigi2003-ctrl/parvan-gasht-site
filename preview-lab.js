'use strict';
// Only the isolated, synthetic demo is served on this preview port.
const build=require('./booking-lab');
require('node:http').createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)||new URL(req.url,'http://localhost').pathname!=='/'){
  res.writeHead(404);res.end();return;
 }
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'});
 res.end(build());
}).listen(3000,'0.0.0.0');
