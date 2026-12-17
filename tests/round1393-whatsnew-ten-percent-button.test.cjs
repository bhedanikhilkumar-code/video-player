const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Ten percent button", "#lpTenPctBtn")'));
console.log('PASS What is new lists Ten percent button');
