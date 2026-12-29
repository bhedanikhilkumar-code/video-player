const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy sound state button", "#lpCopyMuteBtn")'));
console.log('PASS What is new lists Copy sound state button');
