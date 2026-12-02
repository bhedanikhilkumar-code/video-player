const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed half button", "speed to half button 0.5x slow playback rate local file", "#lpSpeedHalfBtn"]'));assert.ok(src.includes('id="lpSpeedHalfBtn"'));
console.log('PASS the feature finder points Speed half button at the lpSpeedHalfBtn row');
