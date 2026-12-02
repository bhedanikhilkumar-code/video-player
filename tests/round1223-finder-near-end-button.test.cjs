const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Near end button", "jump near the end button last second finish seek local file", "#lpEndBtn"]'));assert.ok(src.includes('id="lpEndBtn"'));
console.log('PASS the feature finder points Near end button at the lpEndBtn row');
