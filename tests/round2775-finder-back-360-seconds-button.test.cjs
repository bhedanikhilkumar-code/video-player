const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 360 seconds button", "back 360 seconds button rewind seek local file", "#lpBack360Btn"]'));assert.ok(src.includes('id="lpBack360Btn"'));
console.log('PASS the feature finder points Back 360 seconds button at the lpBack360Btn row');
