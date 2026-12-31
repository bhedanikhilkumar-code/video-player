const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 9 seconds button", "back 9 seconds button rewind seek local file", "#lpBack9Btn"]'));assert.ok(src.includes('id="lpBack9Btn"'));
console.log('PASS the feature finder points Back 9 seconds button at the lpBack9Btn row');
