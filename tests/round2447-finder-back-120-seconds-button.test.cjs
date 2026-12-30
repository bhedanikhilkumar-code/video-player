const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 120 seconds button", "back 120 seconds button rewind seek local file", "#lpBack120Btn"]'));assert.ok(src.includes('id="lpBack120Btn"'));
console.log('PASS the feature finder points Back 120 seconds button at the lpBack120Btn row');
