const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Play last seconds button", "play the last seconds button ending finish start local file", "#lpPlayLastBtn"]'));assert.ok(src.includes('id="lpPlayLastBtn"'));
console.log('PASS the feature finder points Play last seconds button at the lpPlayLastBtn row');
