const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 900 seconds button", "#lpFwd900Btn")'));
console.log('PASS What is new lists Forward 900 seconds button');
