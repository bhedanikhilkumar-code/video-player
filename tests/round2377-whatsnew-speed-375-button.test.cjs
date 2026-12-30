const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 3.75x button", "#lpSpd375Btn")'));
console.log('PASS What is new lists Speed 3.75x button');
