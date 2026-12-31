const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 40 seconds button", "back 40 seconds button rewind seek local file", "#lpBack40Btn"]'));assert.ok(src.includes('id="lpBack40Btn"'));
console.log('PASS the feature finder points Back 40 seconds button at the lpBack40Btn row');
