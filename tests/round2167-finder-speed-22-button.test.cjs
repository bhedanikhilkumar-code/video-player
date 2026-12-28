const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 2.2x button", "speed to 2.2x button playback rate local file", "#lpSpd22Btn"]'));assert.ok(src.includes('id="lpSpd22Btn"'));
console.log('PASS the feature finder points Speed 2.2x button at the lpSpd22Btn row');
