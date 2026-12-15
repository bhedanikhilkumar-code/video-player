const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Three quarters button", "#lpThreeQBtn")'));
console.log('PASS What is new lists Three quarters button');
