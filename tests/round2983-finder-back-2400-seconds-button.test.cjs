const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 2400 seconds button", "back 2400 seconds button rewind seek local file", "#lpBack2400Btn"]'));assert.ok(src.includes('id="lpBack2400Btn"'));
console.log('PASS the feature finder points Back 2400 seconds button at the lpBack2400Btn row');
