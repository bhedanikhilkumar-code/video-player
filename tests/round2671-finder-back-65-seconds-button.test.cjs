const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 65 seconds button", "back 65 seconds button rewind seek local file", "#lpBack65Btn"]'));assert.ok(src.includes('id="lpBack65Btn"'));
console.log('PASS the feature finder points Back 65 seconds button at the lpBack65Btn row');
