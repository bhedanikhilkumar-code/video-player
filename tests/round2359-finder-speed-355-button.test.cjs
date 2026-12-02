const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.55x button", "speed to 3.55x button playback rate local file", "#lpSpd355Btn"]'));assert.ok(src.includes('id="lpSpd355Btn"'));
console.log('PASS the feature finder points Speed 3.55x button at the lpSpd355Btn row');
