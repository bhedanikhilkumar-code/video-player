const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 60 percent button", "volume to 60 percent button loudness local file", "#lpVol60Btn"]'));assert.ok(src.includes('id="lpVol60Btn"'));
console.log('PASS the feature finder points Volume 60 percent button at the lpVol60Btn row');
