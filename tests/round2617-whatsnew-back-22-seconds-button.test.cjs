const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 22 seconds button", "#lpBack22Btn")'));
console.log('PASS What is new lists Back 22 seconds button');
