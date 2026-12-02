const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume full button", "volume to full button 100 percent maximum loudness local file", "#lpVol100Btn"]'));assert.ok(src.includes('id="lpVol100Btn"'));
console.log('PASS the feature finder points Volume full button at the lpVol100Btn row');
