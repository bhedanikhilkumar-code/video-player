const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 90 seconds button", "#lpFwd90Btn")'));
console.log('PASS What is new lists Forward 90 seconds button');
