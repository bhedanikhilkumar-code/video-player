const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 2400 seconds button", "#lpFwd2400Btn")'));
console.log('PASS What is new lists Forward 2400 seconds button');
