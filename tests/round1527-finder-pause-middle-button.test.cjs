const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Pause at middle button", "pause at the middle button halfway stop local file", "#lpPauseMidBtn"]'));assert.ok(src.includes('id="lpPauseMidBtn"'));
console.log('PASS the feature finder points Pause at middle button at the lpPauseMidBtn row');
