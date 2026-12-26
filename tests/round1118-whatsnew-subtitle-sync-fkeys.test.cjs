const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Subtitle sync keys", "#sc49")'));
console.log('PASS What is new lists Subtitle sync keys');
