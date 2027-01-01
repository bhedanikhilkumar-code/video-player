const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 660 seconds button", "#lpFwd660Btn")'));
console.log('PASS What is new lists Forward 660 seconds button');
