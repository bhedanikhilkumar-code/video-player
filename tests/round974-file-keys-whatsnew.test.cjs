const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("File player keys", "#sc32")'));
console.log('PASS What is new lists File player keys');
