const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 1.75x button", "speed to 1.75x button playback rate faster local file", "#lpSpd175Btn"]'));assert.ok(src.includes('id="lpSpd175Btn"'));
console.log('PASS the feature finder points Speed 1.75x button at the lpSpd175Btn row');
