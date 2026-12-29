const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 6000 seconds button", "#lpBack6000Btn")'));
console.log('PASS What is new lists Back 6000 seconds button');
