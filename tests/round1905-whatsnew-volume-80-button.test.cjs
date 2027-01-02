const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 80 percent button", "#lpVol80Btn")'));
console.log('PASS What is new lists Volume 80 percent button');
