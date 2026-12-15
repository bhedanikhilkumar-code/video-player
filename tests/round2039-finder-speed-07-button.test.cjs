const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 0.7x button", "speed to 0.7x button playback rate local file", "#lpSpd07Btn"]'));assert.ok(src.includes('id="lpSpd07Btn"'));
console.log('PASS the feature finder points Speed 0.7x button at the lpSpd07Btn row');
