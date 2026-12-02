const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 40 percent button", "volume to 40 percent button loudness local file", "#lpVol40Btn"]'));assert.ok(src.includes('id="lpVol40Btn"'));
console.log('PASS the feature finder points Volume 40 percent button at the lpVol40Btn row');
