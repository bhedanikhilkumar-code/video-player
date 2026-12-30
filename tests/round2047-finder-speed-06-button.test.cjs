const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 0.6x button", "speed to 0.6x button playback rate local file", "#lpSpd06Btn"]'));assert.ok(src.includes('id="lpSpd06Btn"'));
console.log('PASS the feature finder points Speed 0.6x button at the lpSpd06Btn row');
