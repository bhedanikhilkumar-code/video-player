const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 60 seconds button", "#lpBack60Btn")'));
console.log('PASS What is new lists Back 60 seconds button');
