const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Speed three quarters button", "speed to three quarters button 0.75x slower playback rate local file", "#lpSpeed34Btn"]'));assert.ok(src.includes('id="lpSpeed34Btn"'));
console.log('PASS the feature finder points Speed three quarters button at the lpSpeed34Btn row');
