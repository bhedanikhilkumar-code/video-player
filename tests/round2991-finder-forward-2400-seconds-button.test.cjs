const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Forward 2400 seconds button", "forward 2400 seconds button skip seek local file", "#lpFwd2400Btn"]'));assert.ok(src.includes('id="lpFwd2400Btn"'));
console.log('PASS the feature finder points Forward 2400 seconds button at the lpFwd2400Btn row');
