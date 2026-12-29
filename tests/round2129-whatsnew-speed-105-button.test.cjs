const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 1.05x button", "#lpSpd105Btn")'));
console.log('PASS What is new lists Speed 1.05x button');
