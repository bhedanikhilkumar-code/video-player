const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.8x button", "speed to 3.8x button playback rate local file", "#lpSpd38Btn"]'));assert.ok(src.includes('id="lpSpd38Btn"'));
console.log('PASS the feature finder points Speed 3.8x button at the lpSpd38Btn row');
