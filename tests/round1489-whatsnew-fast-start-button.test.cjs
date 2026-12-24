const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Fast replay button", "#lpFastStartBtn")'));
console.log('PASS What is new lists Fast replay button');
