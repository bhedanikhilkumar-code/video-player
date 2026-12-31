const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy speed button", "#lpCopySpeedBtn")'));
console.log('PASS What is new lists Copy speed button');
