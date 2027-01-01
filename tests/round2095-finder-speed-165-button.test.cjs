const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.65x button", "speed to 1.65x button playback rate local file", "#lpSpd165Btn"]'));assert.ok(src.includes('id="lpSpd165Btn"'));
console.log('PASS the feature finder points Speed 1.65x button at the lpSpd165Btn row');
