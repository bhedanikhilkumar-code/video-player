const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.55x button", "speed to 1.55x button playback rate local file", "#lpSpd155Btn"]'));assert.ok(src.includes('id="lpSpd155Btn"'));
console.log('PASS the feature finder points Speed 1.55x button at the lpSpd155Btn row');
