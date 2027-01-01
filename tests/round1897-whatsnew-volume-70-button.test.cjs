const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 70 percent button", "#lpVol70Btn")'));
console.log('PASS What is new lists Volume 70 percent button');
