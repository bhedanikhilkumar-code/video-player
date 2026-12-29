const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 20 seconds button", "#lpBack20Btn")'));
console.log('PASS What is new lists Back 20 seconds button');
