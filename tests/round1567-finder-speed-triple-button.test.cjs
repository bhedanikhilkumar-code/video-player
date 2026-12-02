const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed triple button", "speed to triple button 3x fast playback rate local file", "#lpSpeed3Btn"]'));assert.ok(src.includes('id="lpSpeed3Btn"'));
console.log('PASS the feature finder points Speed triple button at the lpSpeed3Btn row');
