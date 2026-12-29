const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.35x button", "speed to 1.35x button playback rate local file", "#lpSpd135Btn"]'));assert.ok(src.includes('id="lpSpd135Btn"'));
console.log('PASS the feature finder points Speed 1.35x button at the lpSpd135Btn row');
