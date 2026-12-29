const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 780 seconds button", "#lpBack780Btn")'));
console.log('PASS What is new lists Back 780 seconds button');
