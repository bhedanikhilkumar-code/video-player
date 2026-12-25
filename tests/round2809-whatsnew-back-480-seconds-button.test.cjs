const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 480 seconds button", "#lpBack480Btn")'));
console.log('PASS What is new lists Back 480 seconds button');
