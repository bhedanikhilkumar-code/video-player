const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 14 seconds button", "back 14 seconds button rewind seek local file", "#lpBack14Btn"]'));assert.ok(src.includes('id="lpBack14Btn"'));
console.log('PASS the feature finder points Back 14 seconds button at the lpBack14Btn row');
