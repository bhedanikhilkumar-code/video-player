const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 1800 seconds button", "#lpFwd1800Btn")'));
console.log('PASS What is new lists Forward 1800 seconds button');
