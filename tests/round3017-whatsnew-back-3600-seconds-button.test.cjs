const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 3600 seconds button", "#lpBack3600Btn")'));
console.log('PASS What is new lists Back 3600 seconds button');
