const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 25 seconds button", "back 25 seconds button rewind seek local file", "#lpBack25Btn"]'));assert.ok(src.includes('id="lpBack25Btn"'));
console.log('PASS the feature finder points Back 25 seconds button at the lpBack25Btn row');
