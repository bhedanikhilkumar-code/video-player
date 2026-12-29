const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 20 seconds button", "back 20 seconds button rewind seek local file", "#lpBack20Btn"]'));assert.ok(src.includes('id="lpBack20Btn"'));
console.log('PASS the feature finder points Back 20 seconds button at the lpBack20Btn row');
