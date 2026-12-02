const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 2.75x button", "speed to 2.75x button playback rate local file", "#lpSpd275Btn"]'));assert.ok(src.includes('id="lpSpd275Btn"'));
console.log('PASS the feature finder points Speed 2.75x button at the lpSpd275Btn row');
