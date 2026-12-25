const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.1x button", "speed to 1.1x button playback rate local file", "#lpSpd11Btn"]'));assert.ok(src.includes('id="lpSpd11Btn"'));
console.log('PASS the feature finder points Speed 1.1x button at the lpSpd11Btn row');
