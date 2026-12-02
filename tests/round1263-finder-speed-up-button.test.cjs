const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed up button", "speed up a little button faster playback rate step local file", "#lpSpeedUpBtn"]'));assert.ok(src.includes('id="lpSpeedUpBtn"'));
console.log('PASS the feature finder points Speed up button at the lpSpeedUpBtn row');
