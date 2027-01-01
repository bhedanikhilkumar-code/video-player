const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 25 seconds button", "#lpFwd25Btn")'));
console.log('PASS What is new lists Forward 25 seconds button');
