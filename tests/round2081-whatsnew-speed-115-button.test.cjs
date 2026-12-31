const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed 1.15x button", "#lpSpd115Btn")'));
console.log('PASS What is new lists Speed 1.15x button');
