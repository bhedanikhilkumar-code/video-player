const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed 3.95x button", "speed to 3.95x button playback rate local file", "#lpSpd395Btn"]'));assert.ok(src.includes('id="lpSpd395Btn"'));
console.log('PASS the feature finder points Speed 3.95x button at the lpSpd395Btn row');
