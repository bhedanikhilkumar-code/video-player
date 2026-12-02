const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 70 percent button", "volume to 70 percent button loudness local file", "#lpVol70Btn"]'));assert.ok(src.includes('id="lpVol70Btn"'));
console.log('PASS the feature finder points Volume 70 percent button at the lpVol70Btn row');
