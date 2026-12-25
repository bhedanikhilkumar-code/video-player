const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 120 seconds button", "#lpBack120Btn")'));
console.log('PASS What is new lists Back 120 seconds button');
