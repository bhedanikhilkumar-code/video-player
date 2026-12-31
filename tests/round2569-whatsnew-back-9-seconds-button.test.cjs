const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 9 seconds button", "#lpBack9Btn")'));
console.log('PASS What is new lists Back 9 seconds button');
