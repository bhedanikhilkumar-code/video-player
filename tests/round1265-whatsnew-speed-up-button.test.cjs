const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed up button", "#lpSpeedUpBtn")'));
console.log('PASS What is new lists Speed up button');
