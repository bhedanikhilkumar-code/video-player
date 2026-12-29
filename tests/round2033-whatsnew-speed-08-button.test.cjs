const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 0.8x button", "#lpSpd08Btn")'));
console.log('PASS What is new lists Speed 0.8x button');
