const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 42 seconds button", "back 42 seconds button rewind seek local file", "#lpBack42Btn"]'));assert.ok(src.includes('id="lpBack42Btn"'));
console.log('PASS the feature finder points Back 42 seconds button at the lpBack42Btn row');
