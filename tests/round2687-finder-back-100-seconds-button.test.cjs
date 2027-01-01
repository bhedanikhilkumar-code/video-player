const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 100 seconds button", "back 100 seconds button rewind seek local file", "#lpBack100Btn"]'));assert.ok(src.includes('id="lpBack100Btn"'));
console.log('PASS the feature finder points Back 100 seconds button at the lpBack100Btn row');
