const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 1.05x button", "speed to 1.05x button playback rate local file", "#lpSpd105Btn"]'));assert.ok(src.includes('id="lpSpd105Btn"'));
console.log('PASS the feature finder points Speed 1.05x button at the lpSpd105Btn row');
