const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 2.7x button", "speed to 2.7x button playback rate local file", "#lpSpd27Btn"]'));assert.ok(src.includes('id="lpSpd27Btn"'));
console.log('PASS the feature finder points Speed 2.7x button at the lpSpd27Btn row');
