const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 960 seconds button", "#lpBack960Btn")'));
console.log('PASS What is new lists Back 960 seconds button');
