const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 2.4x button", "speed to 2.4x button playback rate local file", "#lpSpd24Btn"]'));assert.ok(src.includes('id="lpSpd24Btn"'));
console.log('PASS the feature finder points Speed 2.4x button at the lpSpd24Btn row');
