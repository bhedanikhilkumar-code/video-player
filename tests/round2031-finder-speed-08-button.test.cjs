const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 0.8x button", "speed to 0.8x button playback rate local file", "#lpSpd08Btn"]'));assert.ok(src.includes('id="lpSpd08Btn"'));
console.log('PASS the feature finder points Speed 0.8x button at the lpSpd08Btn row');
