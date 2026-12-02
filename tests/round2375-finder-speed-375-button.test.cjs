const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.75x button", "speed to 3.75x button playback rate local file", "#lpSpd375Btn"]'));assert.ok(src.includes('id="lpSpd375Btn"'));
console.log('PASS the feature finder points Speed 3.75x button at the lpSpd375Btn row');
