const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 20 percent button", "volume to 20 percent button loudness local file", "#lpVol20Btn"]'));assert.ok(src.includes('id="lpVol20Btn"'));
console.log('PASS the feature finder points Volume 20 percent button at the lpVol20Btn row');
