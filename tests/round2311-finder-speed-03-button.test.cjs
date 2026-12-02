const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 0.3x button", "speed to 0.3x button playback rate local file", "#lpSpd03Btn"]'));assert.ok(src.includes('id="lpSpd03Btn"'));
console.log('PASS the feature finder points Speed 0.3x button at the lpSpd03Btn row');
