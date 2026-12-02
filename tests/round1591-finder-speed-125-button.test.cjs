const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 1.25x button", "speed to 1.25x button playback rate faster local file", "#lpSpd125Btn"]'));assert.ok(src.includes('id="lpSpd125Btn"'));
console.log('PASS the feature finder points Speed 1.25x button at the lpSpd125Btn row');
