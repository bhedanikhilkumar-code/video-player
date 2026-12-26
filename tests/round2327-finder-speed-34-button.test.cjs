const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 3.4x button", "speed to 3.4x button playback rate local file", "#lpSpd34Btn"]'));assert.ok(src.includes('id="lpSpd34Btn"'));
console.log('PASS the feature finder points Speed 3.4x button at the lpSpd34Btn row');
