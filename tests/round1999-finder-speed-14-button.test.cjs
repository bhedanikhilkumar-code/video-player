const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.4x button", "speed to 1.4x button playback rate local file", "#lpSpd14Btn"]'));assert.ok(src.includes('id="lpSpd14Btn"'));
console.log('PASS the feature finder points Speed 1.4x button at the lpSpd14Btn row');
