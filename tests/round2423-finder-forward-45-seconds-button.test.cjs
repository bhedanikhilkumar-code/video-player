const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Forward 45 seconds button", "forward 45 seconds button skip seek local file", "#lpFwd45Btn"]'));assert.ok(src.includes('id="lpFwd45Btn"'));
console.log('PASS the feature finder points Forward 45 seconds button at the lpFwd45Btn row');
