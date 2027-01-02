const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 4x button", "speed to 4x button playback rate fastest local file", "#lpSpd4Btn"]'));assert.ok(src.includes('id="lpSpd4Btn"'));
console.log('PASS the feature finder points Speed 4x button at the lpSpd4Btn row');
