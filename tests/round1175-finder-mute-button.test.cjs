const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Mute button", "mute button unmute sound off on silent volume quiet local file", "#lpMuteBtn"]'));assert.ok(src.includes('id="lpMuteBtn"'));
console.log('PASS the feature finder points Mute button at the lpMuteBtn row');
