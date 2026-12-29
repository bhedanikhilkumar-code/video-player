const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 0.75x button", "speed to 0.75x button playback rate slower local file", "#lpSpd075Btn"]'));assert.ok(src.includes('id="lpSpd075Btn"'));
console.log('PASS the feature finder points Speed 0.75x button at the lpSpd075Btn row');
