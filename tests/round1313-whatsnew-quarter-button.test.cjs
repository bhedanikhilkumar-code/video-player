const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Quarter button", "#lpQuarterBtn")'));
console.log('PASS What is new lists Quarter button');
