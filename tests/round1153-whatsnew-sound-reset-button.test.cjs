const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Reset sound button", "#lpSoundResetBtn")'));
console.log('PASS What is new lists Reset sound button');
