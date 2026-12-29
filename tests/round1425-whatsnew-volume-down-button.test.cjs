const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Volume down button", "#lpVolDownBtn")'));
console.log('PASS What is new lists Volume down button');
