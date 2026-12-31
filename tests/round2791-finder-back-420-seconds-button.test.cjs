const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 420 seconds button", "back 420 seconds button rewind seek local file", "#lpBack420Btn"]'));assert.ok(src.includes('id="lpBack420Btn"'));
console.log('PASS the feature finder points Back 420 seconds button at the lpBack420Btn row');
