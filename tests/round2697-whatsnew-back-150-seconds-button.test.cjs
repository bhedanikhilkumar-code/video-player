const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 150 seconds button", "#lpBack150Btn")'));
console.log('PASS What is new lists Back 150 seconds button');
