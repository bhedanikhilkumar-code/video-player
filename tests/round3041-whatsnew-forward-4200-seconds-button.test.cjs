const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 4200 seconds button", "#lpFwd4200Btn")'));
console.log('PASS What is new lists Forward 4200 seconds button');
