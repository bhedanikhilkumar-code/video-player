const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Normal speed button", "normal speed button 1x reset playback rate default local file", "#lpSpeed1Btn"]'));assert.ok(src.includes('id="lpSpeed1Btn"'));
console.log('PASS the feature finder points Normal speed button at the lpSpeed1Btn row');
