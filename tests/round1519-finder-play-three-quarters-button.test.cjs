const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Play from three quarters button", "play from three quarters button start 75 percent local file", "#lpPlayThreeQBtn"]'));assert.ok(src.includes('id="lpPlayThreeQBtn"'));
console.log('PASS the feature finder points Play from three quarters button at the lpPlayThreeQBtn row');
