const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy time and length button", "#lpCopyPosBtn")'));
console.log('PASS What is new lists Copy time and length button');
