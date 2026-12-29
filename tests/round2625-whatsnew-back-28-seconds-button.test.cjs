const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 28 seconds button", "#lpBack28Btn")'));
console.log('PASS What is new lists Back 28 seconds button');
