const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.2x button", "speed to 3.2x button playback rate local file", "#lpSpd32Btn"]'));assert.ok(src.includes('id="lpSpd32Btn"'));
console.log('PASS the feature finder points Speed 3.2x button at the lpSpd32Btn row');
