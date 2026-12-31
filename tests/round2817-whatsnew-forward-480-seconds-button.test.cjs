const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 480 seconds button", "#lpFwd480Btn")'));
console.log('PASS What is new lists Forward 480 seconds button');
