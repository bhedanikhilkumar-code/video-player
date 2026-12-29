const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 2.2x button", "#lpSpd22Btn")'));
console.log('PASS What is new lists Speed 2.2x button');
