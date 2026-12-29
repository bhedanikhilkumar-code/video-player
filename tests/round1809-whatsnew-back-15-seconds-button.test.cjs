const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 15 seconds button", "#lpBack15Btn")'));
console.log('PASS What is new lists Back 15 seconds button');
