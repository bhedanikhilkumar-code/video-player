const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy quality label button", "#lpCopyQualBtn")'));
console.log('PASS What is new lists Copy quality label button');
