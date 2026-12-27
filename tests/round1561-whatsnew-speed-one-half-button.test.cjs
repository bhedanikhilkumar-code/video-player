const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed one and a half button", "#lpSpeed15Btn")'));
console.log('PASS What is new lists Speed one and a half button');
