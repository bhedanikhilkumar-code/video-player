const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 0.85x button", "speed to 0.85x button playback rate local file", "#lpSpd085Btn"]'));assert.ok(src.includes('id="lpSpd085Btn"'));
console.log('PASS the feature finder points Speed 0.85x button at the lpSpd085Btn row');
