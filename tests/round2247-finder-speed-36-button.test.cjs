const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 3.6x button", "speed to 3.6x button playback rate local file", "#lpSpd36Btn"]'));assert.ok(src.includes('id="lpSpd36Btn"'));
console.log('PASS the feature finder points Speed 3.6x button at the lpSpd36Btn row');
