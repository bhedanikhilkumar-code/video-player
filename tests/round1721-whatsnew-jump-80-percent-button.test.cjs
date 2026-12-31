const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Jump to 80 percent button", "#lpJump80Btn")'));
console.log('PASS What is new lists Jump to 80 percent button');
