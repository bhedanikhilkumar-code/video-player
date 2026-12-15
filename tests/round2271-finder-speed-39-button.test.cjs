const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 3.9x button", "speed to 3.9x button playback rate local file", "#lpSpd39Btn"]'));assert.ok(src.includes('id="lpSpd39Btn"'));
console.log('PASS the feature finder points Speed 3.9x button at the lpSpd39Btn row');
