const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 48 seconds button", "back 48 seconds button rewind seek local file", "#lpBack48Btn"]'));assert.ok(src.includes('id="lpBack48Btn"'));
console.log('PASS the feature finder points Back 48 seconds button at the lpBack48Btn row');
