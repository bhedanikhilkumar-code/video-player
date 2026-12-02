const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.5x button", "speed to 3.5x button playback rate local file", "#lpSpd35Btn"]'));assert.ok(src.includes('id="lpSpd35Btn"'));
console.log('PASS the feature finder points Speed 3.5x button at the lpSpd35Btn row');
