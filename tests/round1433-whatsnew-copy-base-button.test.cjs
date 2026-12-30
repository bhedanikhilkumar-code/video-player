const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy base name button", "#lpCopyBaseBtn")'));
console.log('PASS What is new lists Copy base name button');
