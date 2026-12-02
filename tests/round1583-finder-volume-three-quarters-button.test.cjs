const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume three quarters button", "volume to three quarters button 75 percent loudness local file", "#lpVol75Btn"]'));assert.ok(src.includes('id="lpVol75Btn"'));
console.log('PASS the feature finder points Volume three quarters button at the lpVol75Btn row');
