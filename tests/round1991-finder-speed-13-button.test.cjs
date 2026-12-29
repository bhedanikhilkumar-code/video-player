const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.3x button", "speed to 1.3x button playback rate local file", "#lpSpd13Btn"]'));assert.ok(src.includes('id="lpSpd13Btn"'));
console.log('PASS the feature finder points Speed 1.3x button at the lpSpd13Btn row');
