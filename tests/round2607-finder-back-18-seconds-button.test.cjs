const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 18 seconds button", "back 18 seconds button rewind seek local file", "#lpBack18Btn"]'));assert.ok(src.includes('id="lpBack18Btn"'));
console.log('PASS the feature finder points Back 18 seconds button at the lpBack18Btn row');
