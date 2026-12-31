const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 240 seconds button", "#lpFwd240Btn")'));
console.log('PASS What is new lists Forward 240 seconds button');
