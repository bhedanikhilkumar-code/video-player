const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 1.55x button", "#lpSpd155Btn")'));
console.log('PASS What is new lists Speed 1.55x button');
