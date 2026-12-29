const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 840 seconds button", "#lpFwd840Btn")'));
console.log('PASS What is new lists Forward 840 seconds button');
