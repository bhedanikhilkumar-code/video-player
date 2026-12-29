const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Jump to 30 percent button", "#lpJump30Btn")'));
console.log('PASS What is new lists Jump to 30 percent button');
