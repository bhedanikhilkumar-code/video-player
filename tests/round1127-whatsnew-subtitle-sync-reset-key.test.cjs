const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Subtitle sync reset key", "#sc50")'));
console.log('PASS What is new lists Subtitle sync reset key');
