const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Mute and start button", "mute and go to start button silent rewind beginning local file", "#lpMuteStartBtn"]'));assert.ok(src.includes('id="lpMuteStartBtn"'));
console.log('PASS the feature finder points Mute and start button at the lpMuteStartBtn row');
