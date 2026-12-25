const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy repeat flag button", "#lpCopyLoopFlagBtn")'));
console.log('PASS What is new lists Copy repeat flag button');
