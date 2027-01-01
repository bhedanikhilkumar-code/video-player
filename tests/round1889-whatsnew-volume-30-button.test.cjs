const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 30 percent button", "#lpVol30Btn")'));
console.log('PASS What is new lists Volume 30 percent button');
