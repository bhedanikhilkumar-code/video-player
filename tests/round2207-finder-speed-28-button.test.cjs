const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 2.8x button", "speed to 2.8x button playback rate local file", "#lpSpd28Btn"]'));assert.ok(src.includes('id="lpSpd28Btn"'));
console.log('PASS the feature finder points Speed 2.8x button at the lpSpd28Btn row');
