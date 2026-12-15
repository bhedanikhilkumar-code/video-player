const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume 45 percent button", "#lpVol45Btn")'));
console.log('PASS What is new lists Volume 45 percent button');
