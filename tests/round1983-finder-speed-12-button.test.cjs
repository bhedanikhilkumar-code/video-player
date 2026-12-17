const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.2x button", "speed to 1.2x button playback rate local file", "#lpSpd12Btn"]'));assert.ok(src.includes('id="lpSpd12Btn"'));
console.log('PASS the feature finder points Speed 1.2x button at the lpSpd12Btn row');
