const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Sort keys", "#sc36")'));
console.log('PASS What is new lists Sort keys');
