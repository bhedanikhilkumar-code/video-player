const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 90 percent button", "volume to 90 percent button loudness local file", "#lpVol90Btn"]'));assert.ok(src.includes('id="lpVol90Btn"'));
console.log('PASS the feature finder points Volume 90 percent button at the lpVol90Btn row');
