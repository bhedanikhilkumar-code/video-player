const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 11 seconds button", "back 11 seconds button rewind seek local file", "#lpBack11Btn"]'));assert.ok(src.includes('id="lpBack11Btn"'));
console.log('PASS the feature finder points Back 11 seconds button at the lpBack11Btn row');
