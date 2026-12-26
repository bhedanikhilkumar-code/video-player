const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Volume quarter button", "volume to a quarter button 25 percent quiet loudness local file", "#lpVol25Btn"]'));assert.ok(src.includes('id="lpVol25Btn"'));
console.log('PASS the feature finder points Volume quarter button at the lpVol25Btn row');
