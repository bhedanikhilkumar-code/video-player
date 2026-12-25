const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 660 seconds button", "#lpBack660Btn")'));
console.log('PASS What is new lists Back 660 seconds button');
