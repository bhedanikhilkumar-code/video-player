const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Play pause button", "play or pause button toggle stop resume local file", "#lpPlayPauseBtn"]'));assert.ok(src.includes('id="lpPlayPauseBtn"'));
console.log('PASS the feature finder points Play pause button at the lpPlayPauseBtn row');
