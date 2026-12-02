const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 1.8x button", "speed to 1.8x button playback rate local file", "#lpSpd18Btn"]'));assert.ok(src.includes('id="lpSpd18Btn"'));
console.log('PASS the feature finder points Speed 1.8x button at the lpSpd18Btn row');
