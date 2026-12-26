const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 45 seconds button", "#lpFwd45Btn")'));
console.log('PASS What is new lists Forward 45 seconds button');
