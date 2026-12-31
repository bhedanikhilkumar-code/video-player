const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 2.6x button", "speed to 2.6x button playback rate local file", "#lpSpd26Btn"]'));assert.ok(src.includes('id="lpSpd26Btn"'));
console.log('PASS the feature finder points Speed 2.6x button at the lpSpd26Btn row');
