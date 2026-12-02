const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume half button", "volume to half button 50 percent loudness local file", "#lpVol50Btn"]'));assert.ok(src.includes('id="lpVol50Btn"'));
console.log('PASS the feature finder points Volume half button at the lpVol50Btn row');
