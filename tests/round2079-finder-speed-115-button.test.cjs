const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.15x button", "speed to 1.15x button playback rate local file", "#lpSpd115Btn"]'));assert.ok(src.includes('id="lpSpd115Btn"'));
console.log('PASS the feature finder points Speed 1.15x button at the lpSpd115Btn row');
