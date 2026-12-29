const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 2.9x button", "speed to 2.9x button playback rate local file", "#lpSpd29Btn"]'));assert.ok(src.includes('id="lpSpd29Btn"'));
console.log('PASS the feature finder points Speed 2.9x button at the lpSpd29Btn row');
