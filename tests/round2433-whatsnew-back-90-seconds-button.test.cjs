const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 90 seconds button", "#lpBack90Btn")'));
console.log('PASS What is new lists Back 90 seconds button');
