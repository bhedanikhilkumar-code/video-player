const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 1.8x button", "#lpSpd18Btn")'));
console.log('PASS What is new lists Speed 1.8x button');
