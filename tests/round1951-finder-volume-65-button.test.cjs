const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 65 percent button", "volume to 65 percent button loudness local file", "#lpVol65Btn"]'));assert.ok(src.includes('id="lpVol65Btn"'));
console.log('PASS the feature finder points Volume 65 percent button at the lpVol65Btn row');
