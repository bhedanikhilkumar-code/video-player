const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 0.4x button", "speed to 0.4x button playback rate local file", "#lpSpd04Btn"]'));assert.ok(src.includes('id="lpSpd04Btn"'));
console.log('PASS the feature finder points Speed 0.4x button at the lpSpd04Btn row');
