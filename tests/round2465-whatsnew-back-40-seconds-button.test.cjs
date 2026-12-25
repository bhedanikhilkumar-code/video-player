const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 40 seconds button", "#lpBack40Btn")'));
console.log('PASS What is new lists Back 40 seconds button');
