const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 3.15x button", "speed to 3.15x button playback rate local file", "#lpSpd315Btn"]'));assert.ok(src.includes('id="lpSpd315Btn"'));
console.log('PASS the feature finder points Speed 3.15x button at the lpSpd315Btn row');
