const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 55 percent button", "#lpVol55Btn")'));
console.log('PASS What is new lists Volume 55 percent button');
