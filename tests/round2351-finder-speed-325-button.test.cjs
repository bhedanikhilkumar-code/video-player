const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 3.25x button", "speed to 3.25x button playback rate local file", "#lpSpd325Btn"]'));assert.ok(src.includes('id="lpSpd325Btn"'));
console.log('PASS the feature finder points Speed 3.25x button at the lpSpd325Btn row');
