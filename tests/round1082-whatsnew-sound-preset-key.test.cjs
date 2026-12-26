const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Sound preset key", "#sc45")'));
console.log('PASS What is new lists Sound preset key');
