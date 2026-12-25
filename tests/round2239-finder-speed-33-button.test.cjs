const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 3.3x button", "speed to 3.3x button playback rate local file", "#lpSpd33Btn"]'));assert.ok(src.includes('id="lpSpd33Btn"'));
console.log('PASS the feature finder points Speed 3.3x button at the lpSpd33Btn row');
