const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 60 seconds button", "back 60 seconds button rewind seek local file", "#lpBack60Btn"]'));assert.ok(src.includes('id="lpBack60Btn"'));
console.log('PASS the feature finder points Back 60 seconds button at the lpBack60Btn row');
