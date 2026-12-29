const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 2.8x button", "#lpSpd28Btn")'));
console.log('PASS What is new lists Speed 2.8x button');
