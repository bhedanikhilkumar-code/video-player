const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Subtitle size key", "#sc46")'));
console.log('PASS What is new lists Subtitle size key');
