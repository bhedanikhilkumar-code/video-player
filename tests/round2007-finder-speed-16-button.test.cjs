const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.6x button", "speed to 1.6x button playback rate local file", "#lpSpd16Btn"]'));assert.ok(src.includes('id="lpSpd16Btn"'));
console.log('PASS the feature finder points Speed 1.6x button at the lpSpd16Btn row');
