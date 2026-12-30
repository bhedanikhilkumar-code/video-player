const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed triple button", "#lpSpeed3Btn")'));
console.log('PASS What is new lists Speed triple button');
