const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 35 seconds button", "#lpFwd35Btn")'));
console.log('PASS What is new lists Forward 35 seconds button');
