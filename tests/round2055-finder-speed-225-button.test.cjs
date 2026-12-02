const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 2.25x button", "speed to 2.25x button playback rate local file", "#lpSpd225Btn"]'));assert.ok(src.includes('id="lpSpd225Btn"'));
console.log('PASS the feature finder points Speed 2.25x button at the lpSpd225Btn row');
