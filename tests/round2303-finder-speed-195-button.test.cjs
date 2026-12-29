const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.95x button", "speed to 1.95x button playback rate local file", "#lpSpd195Btn"]'));assert.ok(src.includes('id="lpSpd195Btn"'));
console.log('PASS the feature finder points Speed 1.95x button at the lpSpd195Btn row');
