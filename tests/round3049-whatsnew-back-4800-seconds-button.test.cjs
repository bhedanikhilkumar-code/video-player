const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 4800 seconds button", "#lpBack4800Btn")'));
console.log('PASS What is new lists Back 4800 seconds button');
