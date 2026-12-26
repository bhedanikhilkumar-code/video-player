const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Back 35 seconds button", "#lpBack35Btn")'));
console.log('PASS What is new lists Back 35 seconds button');
