const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 22 seconds button", "back 22 seconds button rewind seek local file", "#lpBack22Btn"]'));assert.ok(src.includes('id="lpBack22Btn"'));
console.log('PASS the feature finder points Back 22 seconds button at the lpBack22Btn row');
