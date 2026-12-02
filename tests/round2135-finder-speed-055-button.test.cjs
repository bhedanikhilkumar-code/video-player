const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 0.55x button", "speed to 0.55x button playback rate local file", "#lpSpd055Btn"]'));assert.ok(src.includes('id="lpSpd055Btn"'));
console.log('PASS the feature finder points Speed 0.55x button at the lpSpd055Btn row');
