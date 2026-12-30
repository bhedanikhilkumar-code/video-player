const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 12 seconds button", "#lpBack12Btn")'));
console.log('PASS What is new lists Back 12 seconds button');
