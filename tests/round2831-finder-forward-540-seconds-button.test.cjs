const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 540 seconds button", "forward 540 seconds button skip seek local file", "#lpFwd540Btn"]'));assert.ok(src.includes('id="lpFwd540Btn"'));
console.log('PASS the feature finder points Forward 540 seconds button at the lpFwd540Btn row');
