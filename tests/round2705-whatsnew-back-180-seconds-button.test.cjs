const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 180 seconds button", "#lpBack180Btn")'));
console.log('PASS What is new lists Back 180 seconds button');
