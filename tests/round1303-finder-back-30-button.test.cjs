const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Back 30s button", "back 30 seconds button rewind skip backward local file", "#lpBack30Btn"]'));assert.ok(src.includes('id="lpBack30Btn"'));
console.log('PASS the feature finder points Back 30s button at the lpBack30Btn row');
