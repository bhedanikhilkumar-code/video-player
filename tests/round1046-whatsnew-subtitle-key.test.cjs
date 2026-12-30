const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Subtitle file key", "#sc41")'));
console.log('PASS What is new lists Subtitle file key');
