const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Middle button", "#lpMidBtn")'));
console.log('PASS What is new lists Middle button');
