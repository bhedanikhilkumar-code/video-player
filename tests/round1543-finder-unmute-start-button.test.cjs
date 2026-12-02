const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Unmute and play button", "unmute and play button sound on resume local file", "#lpUnmuteStartBtn"]'));assert.ok(src.includes('id="lpUnmuteStartBtn"'));
console.log('PASS the feature finder points Unmute and play button at the lpUnmuteStartBtn row');
