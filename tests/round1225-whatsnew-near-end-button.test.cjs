const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Near end button", "#lpEndBtn")'));
console.log('PASS What is new lists Near end button');
