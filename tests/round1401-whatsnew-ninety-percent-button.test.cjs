const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Ninety percent button", "#lpNinetyPctBtn")'));
console.log('PASS What is new lists Ninety percent button');
