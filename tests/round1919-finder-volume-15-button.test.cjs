const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Volume 15 percent button", "volume to 15 percent button loudness local file", "#lpVol15Btn"]'));assert.ok(src.includes('id="lpVol15Btn"'));
console.log('PASS the feature finder points Volume 15 percent button at the lpVol15Btn row');
