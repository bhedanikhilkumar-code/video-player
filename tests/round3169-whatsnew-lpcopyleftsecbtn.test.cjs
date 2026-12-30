const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy time left in seconds button", "#lpCopyLeftSecBtn")'));
console.log('PASS What is new lists Copy time left in seconds button');
