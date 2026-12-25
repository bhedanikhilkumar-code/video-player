const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 1200 seconds button", "#lpBack1200Btn")'));
console.log('PASS What is new lists Back 1200 seconds button');
