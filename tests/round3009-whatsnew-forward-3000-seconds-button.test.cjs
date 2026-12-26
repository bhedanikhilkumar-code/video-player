const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 3000 seconds button", "#lpFwd3000Btn")'));
console.log('PASS What is new lists Forward 3000 seconds button');
