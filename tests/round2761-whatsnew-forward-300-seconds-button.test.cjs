const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 300 seconds button", "#lpFwd300Btn")'));
console.log('PASS What is new lists Forward 300 seconds button');
