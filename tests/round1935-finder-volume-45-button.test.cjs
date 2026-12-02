const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 45 percent button", "volume to 45 percent button loudness local file", "#lpVol45Btn"]'));assert.ok(src.includes('id="lpVol45Btn"'));
console.log('PASS the feature finder points Volume 45 percent button at the lpVol45Btn row');
