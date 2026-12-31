const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Jump to 35 percent button", "#lpJump35Btn")'));
console.log('PASS What is new lists Jump to 35 percent button');
