const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speaker key", "#sc34")'));
console.log('PASS What is new lists Speaker key');
