const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 45 seconds button", "#lpBack45Btn")'));
console.log('PASS What is new lists Back 45 seconds button');
