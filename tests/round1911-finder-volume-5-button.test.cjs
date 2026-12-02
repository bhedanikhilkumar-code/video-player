const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 5 percent button", "volume to 5 percent button loudness local file", "#lpVol5Btn"]'));assert.ok(src.includes('id="lpVol5Btn"'));
console.log('PASS the feature finder points Volume 5 percent button at the lpVol5Btn row');
