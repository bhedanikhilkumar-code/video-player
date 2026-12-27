const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 240 seconds button", "back 240 seconds button rewind seek local file", "#lpBack240Btn"]'));assert.ok(src.includes('id="lpBack240Btn"'));
console.log('PASS the feature finder points Back 240 seconds button at the lpBack240Btn row');
