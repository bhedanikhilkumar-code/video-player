const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 65 percent button", "#lpVol65Btn")'));
console.log('PASS What is new lists Volume 65 percent button');
