const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 0.65x button", "speed to 0.65x button playback rate local file", "#lpSpd065Btn"]'));assert.ok(src.includes('id="lpSpd065Btn"'));
console.log('PASS the feature finder points Speed 0.65x button at the lpSpd065Btn row');
