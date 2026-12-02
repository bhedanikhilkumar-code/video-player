const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 10 percent button", "volume to 10 percent button loudness local file", "#lpVol10Btn"]'));assert.ok(src.includes('id="lpVol10Btn"'));
console.log('PASS the feature finder points Volume 10 percent button at the lpVol10Btn row');
