const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 1200 seconds button", "back 1200 seconds button rewind seek local file", "#lpBack1200Btn"]'));assert.ok(src.includes('id="lpBack1200Btn"'));
console.log('PASS the feature finder points Back 1200 seconds button at the lpBack1200Btn row');
