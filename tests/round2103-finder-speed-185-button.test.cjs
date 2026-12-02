const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 1.85x button", "speed to 1.85x button playback rate local file", "#lpSpd185Btn"]'));assert.ok(src.includes('id="lpSpd185Btn"'));
console.log('PASS the feature finder points Speed 1.85x button at the lpSpd185Btn row');
