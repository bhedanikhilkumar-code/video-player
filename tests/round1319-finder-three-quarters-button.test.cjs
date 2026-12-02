const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Three quarters button", "jump to three quarters button 75 percent seek local file", "#lpThreeQBtn"]'));assert.ok(src.includes('id="lpThreeQBtn"'));
console.log('PASS the feature finder points Three quarters button at the lpThreeQBtn row');
