const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 0.25x button", "speed to 0.25x button playback rate slowest local file", "#lpSpd025Btn"]'));assert.ok(src.includes('id="lpSpd025Btn"'));
console.log('PASS the feature finder points Speed 0.25x button at the lpSpd025Btn row');
