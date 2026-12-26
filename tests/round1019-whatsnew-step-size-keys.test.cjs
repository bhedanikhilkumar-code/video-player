const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Step size keys", "#sc38")'));
console.log('PASS What is new lists Step size keys');
