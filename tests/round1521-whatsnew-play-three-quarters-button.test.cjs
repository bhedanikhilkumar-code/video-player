const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Play from three quarters button", "#lpPlayThreeQBtn")'));
console.log('PASS What is new lists Play from three quarters button');
