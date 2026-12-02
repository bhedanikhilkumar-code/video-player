const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 80 percent button", "volume to 80 percent button loudness local file", "#lpVol80Btn"]'));assert.ok(src.includes('id="lpVol80Btn"'));
console.log('PASS the feature finder points Volume 80 percent button at the lpVol80Btn row');
