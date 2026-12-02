const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 0.45x button", "speed to 0.45x button playback rate local file", "#lpSpd045Btn"]'));assert.ok(src.includes('id="lpSpd045Btn"'));
console.log('PASS the feature finder points Speed 0.45x button at the lpSpd045Btn row');
