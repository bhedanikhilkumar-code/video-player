const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 2.1x button", "speed to 2.1x button playback rate local file", "#lpSpd21Btn"]'));assert.ok(src.includes('id="lpSpd21Btn"'));
console.log('PASS the feature finder points Speed 2.1x button at the lpSpd21Btn row');
