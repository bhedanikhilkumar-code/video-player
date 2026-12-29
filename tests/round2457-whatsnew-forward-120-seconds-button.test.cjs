const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 120 seconds button", "#lpFwd120Btn")'));
console.log('PASS What is new lists Forward 120 seconds button');
