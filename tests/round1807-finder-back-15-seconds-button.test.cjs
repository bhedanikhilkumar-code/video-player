const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 15 seconds button", "back 15 seconds button rewind seek local file", "#lpBack15Btn"]'));assert.ok(src.includes('id="lpBack15Btn"'));
console.log('PASS the feature finder points Back 15 seconds button at the lpBack15Btn row');
