const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Loop file button", "#lpLoopFileBtn")'));
console.log('PASS What is new lists Loop file button');
