const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 0.35x button", "#lpSpd035Btn")'));
console.log('PASS What is new lists Speed 0.35x button');
