const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 360 seconds button", "#lpBack360Btn")'));
console.log('PASS What is new lists Back 360 seconds button');
