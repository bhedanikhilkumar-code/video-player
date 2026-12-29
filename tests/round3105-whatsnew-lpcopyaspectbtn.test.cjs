const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy aspect ratio button", "#lpCopyAspectBtn")'));
console.log('PASS What is new lists Copy aspect ratio button');
