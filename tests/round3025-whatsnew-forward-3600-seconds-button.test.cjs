const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 3600 seconds button", "#lpFwd3600Btn")'));
console.log('PASS What is new lists Forward 3600 seconds button');
