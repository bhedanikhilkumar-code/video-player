const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 95 percent button", "volume to 95 percent button loudness local file", "#lpVol95Btn"]'));assert.ok(src.includes('id="lpVol95Btn"'));
console.log('PASS the feature finder points Volume 95 percent button at the lpVol95Btn row');
