const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 42 seconds button", "#lpBack42Btn")'));
console.log('PASS What is new lists Back 42 seconds button');
