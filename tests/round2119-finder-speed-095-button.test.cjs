const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 0.95x button", "speed to 0.95x button playback rate local file", "#lpSpd095Btn"]'));assert.ok(src.includes('id="lpSpd095Btn"'));
console.log('PASS the feature finder points Speed 0.95x button at the lpSpd095Btn row');
