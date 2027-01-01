const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Save synced key", "#sc51")'));
console.log('PASS What is new lists Save synced key');
