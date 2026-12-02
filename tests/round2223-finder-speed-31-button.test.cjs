const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.1x button", "speed to 3.1x button playback rate local file", "#lpSpd31Btn"]'));assert.ok(src.includes('id="lpSpd31Btn"'));
console.log('PASS the feature finder points Speed 3.1x button at the lpSpd31Btn row');
