const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Speed double button", "#lpSpeed2Btn")'));
console.log('PASS What is new lists Speed double button');
