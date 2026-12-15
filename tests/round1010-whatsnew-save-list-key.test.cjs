const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Save list key", "#sc37")'));
console.log('PASS What is new lists Save list key');
