const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Forward 720 seconds button", "forward 720 seconds button skip seek local file", "#lpFwd720Btn"]'));assert.ok(src.includes('id="lpFwd720Btn"'));
console.log('PASS the feature finder points Forward 720 seconds button at the lpFwd720Btn row');
