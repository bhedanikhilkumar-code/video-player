const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 720 seconds button", "back 720 seconds button rewind seek local file", "#lpBack720Btn"]'));assert.ok(src.includes('id="lpBack720Btn"'));
console.log('PASS the feature finder points Back 720 seconds button at the lpBack720Btn row');
