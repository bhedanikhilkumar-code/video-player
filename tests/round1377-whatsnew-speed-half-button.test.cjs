const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed half button", "#lpSpeedHalfBtn")'));
console.log('PASS What is new lists Speed half button');
