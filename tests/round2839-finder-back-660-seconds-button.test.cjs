const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 660 seconds button", "back 660 seconds button rewind seek local file", "#lpBack660Btn"]'));assert.ok(src.includes('id="lpBack660Btn"'));
console.log('PASS the feature finder points Back 660 seconds button at the lpBack660Btn row');
