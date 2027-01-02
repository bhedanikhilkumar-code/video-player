const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Play start button", "#lpPlayStartBtn")'));
console.log('PASS What is new lists Play start button');
