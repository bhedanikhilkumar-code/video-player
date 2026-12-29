const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 720 seconds button", "#lpFwd720Btn")'));
console.log('PASS What is new lists Forward 720 seconds button');
