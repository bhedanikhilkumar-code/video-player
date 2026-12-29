const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed three quarters button", "#lpSpeed34Btn")'));
console.log('PASS What is new lists Speed three quarters button');
