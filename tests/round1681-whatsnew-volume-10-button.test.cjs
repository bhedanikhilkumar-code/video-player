const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 10 percent button", "#lpVol10Btn")'));
console.log('PASS What is new lists Volume 10 percent button');
