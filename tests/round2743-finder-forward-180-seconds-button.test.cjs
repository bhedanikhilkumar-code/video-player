const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Forward 180 seconds button", "forward 180 seconds button skip seek local file", "#lpFwd180Btn"]'));assert.ok(src.includes('id="lpFwd180Btn"'));
console.log('PASS the feature finder points Forward 180 seconds button at the lpFwd180Btn row');
