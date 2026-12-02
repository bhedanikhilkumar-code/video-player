const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Slow down button", "slow down a little button slower playback rate step local file", "#lpSpeedDownBtn"]'));assert.ok(src.includes('id="lpSpeedDownBtn"'));
console.log('PASS the feature finder points Slow down button at the lpSpeedDownBtn row');
