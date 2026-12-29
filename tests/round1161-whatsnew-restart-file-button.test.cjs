const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Restart file button", "#lpRestartBtn")'));
console.log('PASS What is new lists Restart file button');
