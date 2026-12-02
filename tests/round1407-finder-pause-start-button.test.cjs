const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Stop button", "stop and go to start button pause rewind beginning local file", "#lpPauseStartBtn"]'));assert.ok(src.includes('id="lpPauseStartBtn"'));
console.log('PASS the feature finder points Stop button at the lpPauseStartBtn row');
