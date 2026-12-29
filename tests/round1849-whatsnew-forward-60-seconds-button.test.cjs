const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 60 seconds button", "#lpFwd60Btn")'));
console.log('PASS What is new lists Forward 60 seconds button');
