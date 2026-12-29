const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 780 seconds button", "#lpFwd780Btn")'));
console.log('PASS What is new lists Forward 780 seconds button');
