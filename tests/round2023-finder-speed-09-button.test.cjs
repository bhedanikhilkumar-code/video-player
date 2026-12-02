const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 0.9x button", "speed to 0.9x button playback rate local file", "#lpSpd09Btn"]'));assert.ok(src.includes('id="lpSpd09Btn"'));
console.log('PASS the feature finder points Speed 0.9x button at the lpSpd09Btn row');
