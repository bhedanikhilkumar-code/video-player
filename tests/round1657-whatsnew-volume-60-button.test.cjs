const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 60 percent button", "#lpVol60Btn")'));
console.log('PASS What is new lists Volume 60 percent button');
