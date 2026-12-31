const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy file number button", "#lpCopyNumBtn")'));
console.log('PASS What is new lists Copy file number button');
