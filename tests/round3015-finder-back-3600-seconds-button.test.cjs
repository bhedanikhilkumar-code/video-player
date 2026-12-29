const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 3600 seconds button", "back 3600 seconds button rewind seek local file", "#lpBack3600Btn"]'));assert.ok(src.includes('id="lpBack3600Btn"'));
console.log('PASS the feature finder points Back 3600 seconds button at the lpBack3600Btn row');
