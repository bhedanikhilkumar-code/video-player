const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 180 seconds button", "#lpFwd180Btn")'));
console.log('PASS What is new lists Forward 180 seconds button');
