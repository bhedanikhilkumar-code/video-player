const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 13 seconds button", "#lpBack13Btn")'));
console.log('PASS What is new lists Back 13 seconds button');
