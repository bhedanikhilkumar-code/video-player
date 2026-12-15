const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 90 percent button", "#lpVol90Btn")'));
console.log('PASS What is new lists Volume 90 percent button');
