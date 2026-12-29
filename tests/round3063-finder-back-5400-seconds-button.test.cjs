const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 5400 seconds button", "back 5400 seconds button rewind seek local file", "#lpBack5400Btn"]'));assert.ok(src.includes('id="lpBack5400Btn"'));
console.log('PASS the feature finder points Back 5400 seconds button at the lpBack5400Btn row');
