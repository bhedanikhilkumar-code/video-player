const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 0.25x button", "#lpSpd025Btn")'));
console.log('PASS What is new lists Speed 0.25x button');
