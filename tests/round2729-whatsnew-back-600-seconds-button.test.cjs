const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 600 seconds button", "#lpBack600Btn")'));
console.log('PASS What is new lists Back 600 seconds button');
