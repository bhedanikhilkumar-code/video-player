const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Volume 35 percent button", "volume to 35 percent button loudness local file", "#lpVol35Btn"]'));assert.ok(src.includes('id="lpVol35Btn"'));
console.log('PASS the feature finder points Volume 35 percent button at the lpVol35Btn row');
