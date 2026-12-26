const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Forward 60 seconds button", "forward 60 seconds button skip seek local file", "#lpFwd60Btn"]'));assert.ok(src.includes('id="lpFwd60Btn"'));
console.log('PASS the feature finder points Forward 60 seconds button at the lpFwd60Btn row');
