const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 7 seconds button", "back 7 seconds button rewind seek local file", "#lpBack7Btn"]'));assert.ok(src.includes('id="lpBack7Btn"'));
console.log('PASS the feature finder points Back 7 seconds button at the lpBack7Btn row');
