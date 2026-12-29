const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 420 seconds button", "#lpFwd420Btn")'));
console.log('PASS What is new lists Forward 420 seconds button');
