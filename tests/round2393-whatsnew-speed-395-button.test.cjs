const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 3.95x button", "#lpSpd395Btn")'));
console.log('PASS What is new lists Speed 3.95x button');
