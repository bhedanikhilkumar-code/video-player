const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Middle button", "jump to the middle button halfway center seek local file", "#lpMidBtn"]'));assert.ok(src.includes('id="lpMidBtn"'));
console.log('PASS the feature finder points Middle button at the lpMidBtn row');
