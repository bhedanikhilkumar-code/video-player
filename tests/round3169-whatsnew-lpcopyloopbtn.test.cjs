const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy loop state button", "#lpCopyLoopBtn")'));
console.log('PASS What is new lists Copy loop state button');
