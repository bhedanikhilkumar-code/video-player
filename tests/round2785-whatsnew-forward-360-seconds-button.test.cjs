const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 360 seconds button", "#lpFwd360Btn")'));
console.log('PASS What is new lists Forward 360 seconds button');
