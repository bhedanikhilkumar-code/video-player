const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 20 percent button", "#lpVol20Btn")'));
console.log('PASS What is new lists Volume 20 percent button');
