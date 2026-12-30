const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Jump to middle button", "#lpHalfBtn")'));
console.log('PASS What is new lists Jump to middle button');
