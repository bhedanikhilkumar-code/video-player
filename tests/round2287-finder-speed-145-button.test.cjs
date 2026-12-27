const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.45x button", "speed to 1.45x button playback rate local file", "#lpSpd145Btn"]'));assert.ok(src.includes('id="lpSpd145Btn"'));
console.log('PASS the feature finder points Speed 1.45x button at the lpSpd145Btn row');
