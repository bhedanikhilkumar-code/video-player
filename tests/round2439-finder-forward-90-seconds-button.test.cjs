const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Forward 90 seconds button", "forward 90 seconds button skip seek local file", "#lpFwd90Btn"]'));assert.ok(src.includes('id="lpFwd90Btn"'));
console.log('PASS the feature finder points Forward 90 seconds button at the lpFwd90Btn row');
