const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy file size button", "#lpCopyBytesBtn")'));
console.log('PASS What is new lists Copy file size button');
