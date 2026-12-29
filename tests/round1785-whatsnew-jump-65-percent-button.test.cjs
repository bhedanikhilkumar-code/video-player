const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Jump to 65 percent button", "#lpJump65Btn")'));
console.log('PASS What is new lists Jump to 65 percent button');
