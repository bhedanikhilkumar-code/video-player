const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 16 seconds button", "back 16 seconds button rewind seek local file", "#lpBack16Btn"]'));assert.ok(src.includes('id="lpBack16Btn"'));
console.log('PASS the feature finder points Back 16 seconds button at the lpBack16Btn row');
