const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Forward 540 seconds button", "#lpFwd540Btn")'));
console.log('PASS What is new lists Forward 540 seconds button');
