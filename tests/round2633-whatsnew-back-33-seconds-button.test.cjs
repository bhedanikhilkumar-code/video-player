const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 33 seconds button", "#lpBack33Btn")'));
console.log('PASS What is new lists Back 33 seconds button');
