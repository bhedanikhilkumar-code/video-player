const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Cast key", "#sc40")'));
console.log('PASS What is new lists Cast key');
