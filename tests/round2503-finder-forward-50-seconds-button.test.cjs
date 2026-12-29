const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Forward 50 seconds button", "forward 50 seconds button skip seek local file", "#lpFwd50Btn"]'));assert.ok(src.includes('id="lpFwd50Btn"'));
console.log('PASS the feature finder points Forward 50 seconds button at the lpFwd50Btn row');
