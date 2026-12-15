const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 12 seconds button", "back 12 seconds button rewind seek local file", "#lpBack12Btn"]'));assert.ok(src.includes('id="lpBack12Btn"'));
console.log('PASS the feature finder points Back 12 seconds button at the lpBack12Btn row');
