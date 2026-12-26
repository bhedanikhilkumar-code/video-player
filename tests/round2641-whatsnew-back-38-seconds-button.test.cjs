const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 38 seconds button", "#lpBack38Btn")'));
console.log('PASS What is new lists Back 38 seconds button');
