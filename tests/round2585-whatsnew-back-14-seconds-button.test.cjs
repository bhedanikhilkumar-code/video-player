const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 14 seconds button", "#lpBack14Btn")'));
console.log('PASS What is new lists Back 14 seconds button');
