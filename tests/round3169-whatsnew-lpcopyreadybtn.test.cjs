const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy ready state button", "#lpCopyReadyBtn")'));
console.log('PASS What is new lists Copy ready state button');
