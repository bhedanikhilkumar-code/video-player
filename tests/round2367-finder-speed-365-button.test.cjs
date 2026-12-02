const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.65x button", "speed to 3.65x button playback rate local file", "#lpSpd365Btn"]'));assert.ok(src.includes('id="lpSpd365Btn"'));
console.log('PASS the feature finder points Speed 3.65x button at the lpSpd365Btn row');
