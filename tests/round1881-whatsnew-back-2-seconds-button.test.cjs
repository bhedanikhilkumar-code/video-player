const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 2 seconds button", "#lpBack2Btn")'));
console.log('PASS What is new lists Back 2 seconds button');
