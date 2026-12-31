const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy play state button", "#lpCopyPlayStateBtn")'));
console.log('PASS What is new lists Copy play state button');
