const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 0.45x button", "speed to 0.45x button playback rate local file", "#lpSpd045Btn"]'));assert.ok(src.includes('id="lpSpd045Btn"'));
console.log('PASS the feature finder points Speed 0.45x button at the lpSpd045Btn row');
