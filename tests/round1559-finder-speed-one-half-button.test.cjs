const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed one and a half button", "speed to one and a half button 1.5x faster playback rate local file", "#lpSpeed15Btn"]'));assert.ok(src.includes('id="lpSpeed15Btn"'));
console.log('PASS the feature finder points Speed one and a half button at the lpSpeed15Btn row');
