const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3x button", "speed to 3x button playback rate fast local file", "#lpSpd3Btn"]'));assert.ok(src.includes('id="lpSpd3Btn"'));
console.log('PASS the feature finder points Speed 3x button at the lpSpd3Btn row');
