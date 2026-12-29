const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy percent button", "#lpCopyPctBtn")'));
console.log('PASS What is new lists Copy percent button');
