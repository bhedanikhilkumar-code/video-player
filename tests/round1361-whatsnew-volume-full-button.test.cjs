const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume full button", "#lpVol100Btn")'));
console.log('PASS What is new lists Volume full button');
