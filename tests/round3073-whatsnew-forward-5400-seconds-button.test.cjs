const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 5400 seconds button", "#lpFwd5400Btn")'));
console.log('PASS What is new lists Forward 5400 seconds button');
