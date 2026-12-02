const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 30 percent button", "volume to 30 percent button loudness local file", "#lpVol30Btn"]'));assert.ok(src.includes('id="lpVol30Btn"'));
console.log('PASS the feature finder points Volume 30 percent button at the lpVol30Btn row');
