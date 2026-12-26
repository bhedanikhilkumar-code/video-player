const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 75 seconds button", "#lpFwd75Btn")'));
console.log('PASS What is new lists Forward 75 seconds button');
