const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 80 seconds button", "back 80 seconds button rewind seek local file", "#lpBack80Btn"]'));assert.ok(src.includes('id="lpBack80Btn"'));
console.log('PASS the feature finder points Back 80 seconds button at the lpBack80Btn row');
