const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 960 seconds button", "#lpFwd960Btn")'));
console.log('PASS What is new lists Forward 960 seconds button');
