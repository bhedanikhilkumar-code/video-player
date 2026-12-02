const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.85x button", "speed to 3.85x button playback rate local file", "#lpSpd385Btn"]'));assert.ok(src.includes('id="lpSpd385Btn"'));
console.log('PASS the feature finder points Speed 3.85x button at the lpSpd385Btn row');
