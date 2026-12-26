const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 20 seconds button", "#lpFwd20Btn")'));
console.log('PASS What is new lists Forward 20 seconds button');
