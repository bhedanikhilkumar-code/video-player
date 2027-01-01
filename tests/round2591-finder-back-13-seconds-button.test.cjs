const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 13 seconds button", "back 13 seconds button rewind seek local file", "#lpBack13Btn"]'));assert.ok(src.includes('id="lpBack13Btn"'));
console.log('PASS the feature finder points Back 13 seconds button at the lpBack13Btn row');
