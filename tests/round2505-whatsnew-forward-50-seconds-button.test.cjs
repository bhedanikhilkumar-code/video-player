const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 50 seconds button", "#lpFwd50Btn")'));
console.log('PASS What is new lists Forward 50 seconds button');
