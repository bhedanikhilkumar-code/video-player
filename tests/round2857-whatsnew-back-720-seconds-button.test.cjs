const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 720 seconds button", "#lpBack720Btn")'));
console.log('PASS What is new lists Back 720 seconds button');
