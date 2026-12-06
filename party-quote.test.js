'use strict';const a=require('node:assert/strict'),q=require('./assets/party-quote-v1');
let x=q.calculate(7400000,{adult:2});a.equal(x.total,14800000);a.equal(x.deposit,4440000);a.equal(x.remainder,10360000);
x=q.calculate(7400000,{adult:2,young:1,child:1,infant:1});a.equal(x.knownSubtotal,14800000);a.equal(x.total,null);a.equal(x.deposit,null);a.equal(x.lines.length,4);a.equal(x.lines[1].unit,null);
x=q.calculate(7400000,{adult:2,young:1,child:1,infant:1},{young:1000000,child:6000000,infant:0});a.equal(x.total,21800000);a.equal(x.deposit,6540000);a.equal(x.remainder,15260000);a.equal(x.lines[3].subtotal,0);
a.equal(q.calculate(null,{adult:2}).knownSubtotal,null);a.equal(q.calculate(7400000,{adult:12}).total,null);a.equal(q.calculate(7400000,{adult:2,unclassified:1}).total,null);a.equal(q.calculate(7400000,{adult:-1}),null);
x=q.fromSnapshot({published:true,hotels:[{name:'مرتضوی',rates:[7400000,7700000,6400000,13100000],extra:1200000}]},{hotel:'مرتضوی',train:'raja',nights:8,adult:2});a.equal(x.total,29200000);
a.equal(q.fromSnapshot({published:false},{hotel:'مرتضوی',train:'raja',nights:2,adult:2}).total,null);