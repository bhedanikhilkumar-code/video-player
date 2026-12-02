const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Play start button", "play from the start button restart begin again watch local file", "#lpPlayStartBtn"]'));assert.ok(src.includes('id="lpPlayStartBtn"'));
console.log('PASS the feature finder points Play start button at the lpPlayStartBtn row');
