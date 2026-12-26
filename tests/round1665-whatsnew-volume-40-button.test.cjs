const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 40 percent button", "#lpVol40Btn")'));
console.log('PASS What is new lists Volume 40 percent button');
