const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 5400 seconds button", "#lpBack5400Btn")'));
console.log('PASS What is new lists Back 5400 seconds button');
