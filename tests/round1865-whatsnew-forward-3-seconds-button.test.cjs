const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 3 seconds button", "#lpFwd3Btn")'));
console.log('PASS What is new lists Forward 3 seconds button');
