const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy error state button", "#lpCopyErrBtn")'));
console.log('PASS What is new lists Copy error state button');
