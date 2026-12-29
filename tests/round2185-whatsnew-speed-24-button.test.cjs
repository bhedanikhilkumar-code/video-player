const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 2.4x button", "#lpSpd24Btn")'));
console.log('PASS What is new lists Speed 2.4x button');
