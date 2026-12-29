const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed 2.5x button", "speed to 2.5x button playback rate faster local file", "#lpSpd25Btn"]'));assert.ok(src.includes('id="lpSpd25Btn"'));
console.log('PASS the feature finder points Speed 2.5x button at the lpSpd25Btn row');
