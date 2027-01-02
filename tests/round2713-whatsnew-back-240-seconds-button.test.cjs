const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 240 seconds button", "#lpBack240Btn")'));
console.log('PASS What is new lists Back 240 seconds button');
