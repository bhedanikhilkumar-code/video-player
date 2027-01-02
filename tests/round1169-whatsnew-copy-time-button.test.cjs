const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy time button", "#lpCopyTimeBtn")'));
console.log('PASS What is new lists Copy time button');
