const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Slow replay button", "#lpSlowStartBtn")'));
console.log('PASS What is new lists Slow replay button');
