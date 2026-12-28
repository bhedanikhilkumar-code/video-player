const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy network state button", "#lpCopyNetBtn")'));
console.log('PASS What is new lists Copy network state button');
