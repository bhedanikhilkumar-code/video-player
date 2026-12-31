const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 0.85x button", "#lpSpd085Btn")'));
console.log('PASS What is new lists Speed 0.85x button');
