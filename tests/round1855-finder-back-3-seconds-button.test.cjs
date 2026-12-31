const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 3 seconds button", "back 3 seconds button rewind seek local file", "#lpBack3Btn"]'));assert.ok(src.includes('id="lpBack3Btn"'));
console.log('PASS the feature finder points Back 3 seconds button at the lpBack3Btn row');
