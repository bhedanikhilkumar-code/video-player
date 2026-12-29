const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Volume 55 percent button", "volume to 55 percent button loudness local file", "#lpVol55Btn"]'));assert.ok(src.includes('id="lpVol55Btn"'));
console.log('PASS the feature finder points Volume 55 percent button at the lpVol55Btn row');
