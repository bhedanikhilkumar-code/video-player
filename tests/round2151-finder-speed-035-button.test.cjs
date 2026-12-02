const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 0.35x button", "speed to 0.35x button playback rate local file", "#lpSpd035Btn"]'));assert.ok(src.includes('id="lpSpd035Btn"'));
console.log('PASS the feature finder points Speed 0.35x button at the lpSpd035Btn row');
