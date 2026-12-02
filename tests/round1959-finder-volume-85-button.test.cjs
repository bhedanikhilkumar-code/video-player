const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume 85 percent button", "volume to 85 percent button loudness local file", "#lpVol85Btn"]'));assert.ok(src.includes('id="lpVol85Btn"'));
console.log('PASS the feature finder points Volume 85 percent button at the lpVol85Btn row');
